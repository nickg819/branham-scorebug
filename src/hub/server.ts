import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { parseAction } from '../shared/actions';
import { DEFAULT_PACK, packToGame } from '../shared/gamepack';
import { reduce } from '../shared/reducer';
import { SPONSOR_FILES } from '../shared/show';
import type { Action, GameState, HubMeta } from '../shared/types';
import { pageBuild } from './build';
import { guardRequest, isJson } from './guard';
import { loadLayouts, saveLayouts, withLayout } from './layouts';
import { createPackFlow, currentPackState, type PackFlow } from './packflow';
import { restoreCurrent, type SwapFs } from './packwatch';
import { createSaveQueue, type SaveQueue } from './savequeue';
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

// a damaged state.json must not keep the hub from starting
async function initialState(dir: string, log: Log): Promise<GameState> {
	const saved = await loadState(dir);
	if (saved) {
		try {
			return restoreState(saved);
		} catch (err) {
			log('scorebug: state.json is damaged; starting from the game pack', err);
		}
	}
	return (await currentPackState(dir)) ?? packToGame(DEFAULT_PACK);
}

// owns game state: reduce, broadcast, notify, save
class Core {
	readonly broker = createBroker();
	readonly saves: SaveQueue;
	readonly layoutSaves: SaveQueue;
	readonly flow: PackFlow;
	private readonly meta: Omit<HubMeta, 'serverNow'> = { pendingPack: null, pendingSport: null, packErrors: [], layouts: {}, build: '' };
	private readonly listeners: Listener[] = [];
	private state: GameState = packToGame(DEFAULT_PACK);
	private ready = false; // no save until load() has restored the saved game

	constructor(private readonly o: HubOptions, private readonly now: () => number, private readonly log: Log) {
		this.saves = createSaveQueue(() => (this.ready ? saveState(o.dataDir, this.state, now()) : Promise.resolve()), log);
		this.layoutSaves = createSaveQueue(() => (this.ready ? saveLayouts(o.dataDir, this.meta.layouts) : Promise.resolve()), log);
		this.flow = createPackFlow({
			dataDir: o.dataDir, packDir: o.packDir, fs: o.packFs, log, meta: this.meta,
			replaceState: (next) => this.replaceState(next), publish: () => this.publish(), current: () => this.state,
		});
	}

	fullMeta(): HubMeta {
		return { ...this.meta, serverNow: this.now() };
	}

	getState(): GameState {
		return this.state;
	}

	onChange(fn: Listener): void {
		this.listeners.push(fn);
	}

	async load(): Promise<void> {
		this.meta.build = await pageBuild(this.o.staticDir).catch((err) => { this.log('scorebug: could not read the pages', err); return ''; });
		await restoreCurrent(this.o.dataDir).catch((err) => this.log('scorebug: could not restore current pack', err));
		this.state = await initialState(this.o.dataDir, this.log);
		this.meta.layouts = await loadLayouts(this.o.dataDir);
		this.ready = true;
	}

	dispatch(a: Action): void {
		if (a.type === 'loadPack') return void this.flow.load();
		if (a.type === 'dismissPack') return this.flow.dismiss();
		if (a.type === 'startSport') return void this.flow.start(a.sport);
		if (a.type === 'layout') return this.setLayout(a);
		const r = reduce(this.state, a, this.now());
		if (r.state === this.state && r.events.length === 0) return;
		this.state = r.state;
		void this.saves.request();
		r.events.forEach((event) => this.broker.broadcast({ kind: 'event', event }));
		this.publish();
	}

	private setLayout(a: Extract<Action, { type: 'layout' }>): void {
		this.meta.layouts = withLayout(this.meta.layouts, a.sport, a.view, a.columns);
		void this.layoutSaves.request();
		this.publish();
	}

	private publish(): void {
		const m = this.fullMeta();
		this.broker.broadcast({ kind: 'state', state: this.state, meta: m });
		notify(this.listeners, this.state, m, this.log);
	}

	private replaceState(next: GameState): void {
		this.state = next;
		void this.saves.request();
		if (next.visible) this.broker.broadcast({ kind: 'event', event: { type: 'enter' } });
		this.publish();
	}
}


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

const SPONSOR_PATHS = new Set(SPONSOR_FILES.map((f) => `/${f}`));

// sponsor logos come only from the loaded pack
async function handleSponsor(o: HubOptions, res: ServerResponse, file: string): Promise<void> {
	if (!(await sendFile(res, path.join(o.dataDir, 'current', file)))) send(res, 404, 'not found');
}

async function handleStatic(o: HubOptions, res: ServerResponse, rel: string): Promise<void> {
	const file = safeJoin(o.staticDir, rel);
	if (!file || !(await sendFile(res, file))) send(res, 404, 'not found');
}

async function handlePage(o: HubOptions, res: ServerResponse, name: string): Promise<void> {
	if (!(await sendFile(res, path.join(o.staticDir, name), true))) send(res, 404, 'not found');
}

const PAGES: Record<string, string> = {
	'/': 'index.html', '/bug': 'bug.html', '/bug/': 'bug.html', '/control': 'control.html', '/control/': 'control.html',
};

async function route(o: HubOptions, core: Core, port: number, req: IncomingMessage, res: ServerResponse): Promise<void> {
	if (guardRequest(req, port)) return send(res, 403, 'forbidden');
	const p = (req.url ?? '/').split('?')[0];
	if (req.method === 'POST' && p === '/action') return handleAction(core, req, res);
	if (req.method !== 'GET') return send(res, 404, 'not found');
	if (p === '/events') return core.broker.add(req, res, { kind: 'state', state: core.getState(), meta: core.fullMeta() });
	if (p === '/state') return send(res, 200, JSON.stringify(core.getState()), 'application/json', true);
	if (Object.hasOwn(PAGES, p)) return handlePage(o, res, PAGES[p]);
	if (p === '/logos/home.png' || p === '/logos/away.png') return handleLogo(o, res, p.slice(7));
	if (SPONSOR_PATHS.has(p)) return handleSponsor(o, res, p.slice(1));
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
			core.layoutSaves.flushIfDirty();
		}, SAVE_MS),
		setInterval(() => core.broker.ping(), PING_MS),
		setInterval(() => void core.flow.poll(), packMs),
	];
}

async function closeServer(srv: http.Server | null): Promise<void> {
	if (srv) await new Promise<void>((r) => { srv.close(() => r()); srv.closeAllConnections(); });
}

export function createHub(o: HubOptions): Hub {
	const log: Log = o.log ?? ((m, e) => console.error(m, e));
	const core = new Core(o, o.now ?? Date.now, log);
	let server: http.Server | null = null;
	let timers: NodeJS.Timeout[] = [];
	let stopped = false;
	async function start(): Promise<number> {
		await core.load();
		if (stopped) throw new Error('scorebug: hub stopped before it started');
		const l = listen(o, core, log);
		server = l.srv;
		const port = await l.port;
		timers = startTimers(core, log, o.packPollMs ?? PACK_POLL_MS);
		return port;
	}
	async function stop(): Promise<void> {
		stopped = true;
		timers.forEach(clearInterval);
		timers = [];
		await core.flow.idle();
		core.broker.closeAll();
		const srv = server;
		server = null;
		await closeServer(srv);
		await Promise.all([core.saves.drain(), core.layoutSaves.drain()]);
	}

	return { start, stop, dispatch: (a) => core.dispatch(a), getState: () => core.getState(), onChange: (fn) => core.onChange(fn) };
}
