import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { parseAction } from '../shared/actions';
import { DEFAULT_PACK, packToGame } from '../shared/gamepack';
import { reduce } from '../shared/reducer';
import type { Action, GameState, HubMeta } from '../shared/types';
import { guardRequest, isJson } from './guard';
import { createPackFlow, currentPackState } from './packflow';
import { restoreCurrent, type SwapFs } from './packwatch';
import { createSaveQueue } from './savequeue';
import { createBroker } from './sse';
import { send, sendFile, safeJoin } from './staticfiles';
import { loadState, restoreState, saveState } from './store';

export interface HubOptions {
	dataDir: string;
	packDir: string;
	staticDir: string;
	port: number;
	packPollMs?: number;
	packFs?: SwapFs; // test seam for the pack swap
	now?: () => number;
	log?: (msg: string, err?: unknown) => void;
}

export interface Hub {
	start(): Promise<number>;
	stop(): Promise<void>;
	dispatch(a: Action): void;
	getState(): GameState;
	onChange(fn: (s: GameState, meta: HubMeta) => void): void;
}

const TICK_MS = 100;
const SAVE_MS = 1000;
const PING_MS = 15000;
const PACK_POLL_MS = 2000;
const MAX_BODY = 64 * 1024;

function readBody(req: IncomingMessage): Promise<string | null> {
	return new Promise((resolve) => {
		const chunks: Buffer[] = [];
		let size = 0;
		req.on('data', (c: Buffer) => {
			size += c.length;
			if (size > MAX_BODY) resolve(null); // keep draining so the 400 reaches the client
			else chunks.push(c);
		});
		req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
		req.on('error', () => resolve(null));
	});
}

type Log = (msg: string, err?: unknown) => void;
type Listener = (s: GameState, m: HubMeta) => void;

function notify(listeners: Listener[], state: GameState, m: HubMeta, log: Log): void {
	for (const fn of listeners) {
		try { fn(state, m); } catch (err) { log('scorebug: onChange listener failed', err); }
	}
}

async function initialState(dir: string): Promise<GameState> {
	const saved = await loadState(dir);
	return saved ? restoreState(saved) : (await currentPackState(dir)) ?? packToGame(DEFAULT_PACK);
}

// owns game state: reduce, broadcast, notify, save
function createCore(o: HubOptions, now: () => number, log: Log) {
	const broker = createBroker();
	const meta: Omit<HubMeta, 'serverNow'> = { pendingPack: null, packErrors: [] };
	const listeners: Listener[] = [];
	let state: GameState = packToGame(DEFAULT_PACK);
	const saves = createSaveQueue(() => saveState(o.dataDir, state, now()), log);
	const fullMeta = (): HubMeta => ({ ...meta, serverNow: now() });

	function publish(): void {
		const m = fullMeta();
		broker.broadcast({ kind: 'state', state, meta: m });
		notify(listeners, state, m, log);
	}

	function replaceState(next: GameState): void {
		state = next;
		void saves.request();
		if (next.visible) broker.broadcast({ kind: 'event', event: { type: 'enter' } });
		publish();
	}

	const flow = createPackFlow({
		dataDir: o.dataDir, packDir: o.packDir, fs: o.packFs, log, meta, replaceState, publish, isVisible: () => state.visible,
	});

	function dispatch(a: Action): void {
		if (a.type === 'loadPack') return void flow.load();
		if (a.type === 'dismissPack') return flow.dismiss();
		const r = reduce(state, a, now());
		if (r.state === state && r.events.length === 0) return;
		state = r.state;
		void saves.request();
		r.events.forEach((event) => broker.broadcast({ kind: 'event', event }));
		publish();
	}

	return {
		broker, saves, dispatch, fullMeta, poll: flow.poll, idle: flow.idle,
		load: async () => {
			await restoreCurrent(o.dataDir).catch((err) => log('scorebug: could not restore current pack', err));
			state = await initialState(o.dataDir);
		},
		getState: () => state,
		onChange: (fn: Listener) => void listeners.push(fn),
	};
}

type Core = ReturnType<typeof createCore>;

async function handleAction(core: Core, req: IncomingMessage, res: ServerResponse): Promise<void> {
	if (!isJson(req)) return send(res, 415, 'json only');
	let raw: unknown = null;
	try { raw = JSON.parse((await readBody(req)) ?? ''); } catch { /* stays null */ }
	const action = parseAction(raw);
	if (!action) return send(res, 400, 'bad action');
	core.dispatch(action);
	res.writeHead(204);
	res.end();
}

async function handleLogo(o: HubOptions, res: ServerResponse, name: string): Promise<void> {
	const dirs = [path.join(o.dataDir, 'current'), path.join(o.staticDir, 'default')];
	for (const d of dirs) if (await sendFile(res, path.join(d, 'logos', name))) return;
	send(res, 404, 'not found');
}

async function handleStatic(o: HubOptions, res: ServerResponse, rel: string): Promise<void> {
	const file = safeJoin(o.staticDir, rel);
	if (!file || !(await sendFile(res, file))) send(res, 404, 'not found');
}

async function handlePage(o: HubOptions, res: ServerResponse, name: string): Promise<void> {
	if (!(await sendFile(res, path.join(o.staticDir, name), true))) send(res, 404, 'not found');
}

async function route(o: HubOptions, core: Core, port: number, req: IncomingMessage, res: ServerResponse): Promise<void> {
	if (guardRequest(req, port)) return send(res, 403, 'forbidden');
	const p = (req.url ?? '/').split('?')[0];
	if (req.method === 'POST' && p === '/action') return handleAction(core, req, res);
	if (req.method !== 'GET') return send(res, 404, 'not found');
	if (p === '/events') return core.broker.add(req, res, { kind: 'state', state: core.getState(), meta: core.fullMeta() });
	if (p === '/state') return send(res, 200, JSON.stringify(core.getState()), 'application/json', true);
	if (p === '/bug') return handlePage(o, res, 'bug.html');
	if (p === '/control') return handlePage(o, res, 'control.html');
	if (p === '/logos/home.png' || p === '/logos/away.png') return handleLogo(o, res, p.slice(7));
	if (p.startsWith('/static/')) return handleStatic(o, res, p.slice(8));
	send(res, 404, 'not found');
}

function listen(o: HubOptions, core: Core, log: Log): { srv: http.Server; port: Promise<number> } {
	let bound = 0;
	const srv = http.createServer((req, res) => {
		route(o, core, bound, req, res).catch((err) => {
			log('scorebug: request failed', err);
			if (!res.headersSent) send(res, 500, 'error');
			else res.end();
		});
	});
	const port = new Promise<number>((resolve, reject) => {
		srv.once('error', reject);
		srv.listen(o.port, '127.0.0.1', () => {
			srv.off('error', reject);
			bound = (srv.address() as { port: number }).port;
			resolve(bound);
		});
	});
	return { srv, port };
}

function startTimers(core: Core, log: Log, packMs: number): NodeJS.Timeout[] {
	return [
		setInterval(() => {
			try { core.dispatch({ type: 'tick' }); } catch (err) { log('scorebug: tick failed', err); }
		}, TICK_MS),
		setInterval(() => {
			if (core.getState().clock.runningSince !== null) void core.saves.request();
			else core.saves.flushIfDirty();
		}, SAVE_MS),
		setInterval(() => core.broker.ping(), PING_MS),
		setInterval(() => void core.poll(), packMs),
	];
}

export function createHub(o: HubOptions): Hub {
	const now = o.now ?? Date.now;
	const log: Log = o.log ?? ((m, e) => console.error(m, e));
	const core = createCore(o, now, log);
	let server: http.Server | null = null;
	let timers: NodeJS.Timeout[] = [];

	async function start(): Promise<number> {
		await core.load();
		const l = listen(o, core, log);
		server = l.srv;
		const port = await l.port;
		timers = startTimers(core, log, o.packPollMs ?? PACK_POLL_MS);
		return port;
	}

	async function stop(): Promise<void> {
		timers.forEach(clearInterval);
		timers = [];
		await core.idle();
		core.broker.closeAll();
		const srv = server;
		server = null;
		if (srv) await new Promise<void>((r) => { srv.close(() => r()); srv.closeAllConnections(); });
		await core.saves.drain();
	}

	return { start, stop, dispatch: core.dispatch, getState: core.getState, onChange: core.onChange };
}
