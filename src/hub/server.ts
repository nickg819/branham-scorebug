import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { DEFAULT_PACK, packToGame } from '../shared/gamepack';
import { reduce } from '../shared/reducer';
import type { Action, GameState, HubMessage, HubMeta } from '../shared/types';
import { send, sendFile, safeJoin } from './staticfiles';
import { loadState, restoreState, saveState } from './store';

export interface HubOptions {
	dataDir: string;
	packDir: string;
	staticDir: string;
	port: number;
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

function parseAction(body: string | null): Action | null {
	if (body === null) return null;
	try {
		const v: unknown = JSON.parse(body);
		const type = typeof v === 'object' && v !== null ? (v as { type?: unknown }).type : undefined;
		return typeof type === 'string' ? (v as Action) : null;
	} catch {
		return null;
	}
}

export function createHub(o: HubOptions): Hub {
	const now = o.now ?? Date.now;
	const log = o.log ?? ((m: string, e?: unknown) => console.error(m, e));
	const meta: Omit<HubMeta, 'serverNow'> = { pendingPack: null, packErrors: [] };
	const clients = new Set<ServerResponse>();
	const listeners: Array<(s: GameState, m: HubMeta) => void> = [];
	let state: GameState = packToGame(DEFAULT_PACK);
	let server: http.Server | null = null;
	let timers: NodeJS.Timeout[] = [];
	let saving: Promise<void> | null = null;
	let dirty = false;

	const fullMeta = (): HubMeta => ({ ...meta, serverNow: now() });
	const write = (res: ServerResponse, m: HubMessage) => res.write(`data: ${JSON.stringify(m)}\n\n`);
	const broadcast = (m: HubMessage) => clients.forEach((c) => write(c, m));

	function save(): Promise<void> {
		dirty = true;
		if (saving) return saving;
		saving = (async () => {
			while (dirty) {
				dirty = false;
				try {
					await saveState(o.dataDir, state, now());
				} catch (err) {
					log('scorebug: save failed, will retry', err);
					break;
				}
			}
		})().finally(() => {
			saving = null;
		});
		return saving;
	}

	function dispatch(a: Action): void {
		const r = reduce(state, a, now());
		if (r.state === state && r.events.length === 0) return;
		state = r.state;
		r.events.forEach((event) => broadcast({ kind: 'event', event }));
		const m = fullMeta();
		broadcast({ kind: 'state', state, meta: m });
		listeners.forEach((fn) => fn(state, m));
		void save();
	}

	function handleEvents(req: IncomingMessage, res: ServerResponse): void {
		res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
		clients.add(res);
		req.on('close', () => clients.delete(res));
		write(res, { kind: 'state', state, meta: fullMeta() });
	}

	async function handleAction(req: IncomingMessage, res: ServerResponse): Promise<void> {
		const action = parseAction(await readBody(req));
		if (!action) return send(res, 400, 'bad action');
		dispatch(action);
		res.writeHead(204);
		res.end();
	}

	async function handleLogo(res: ServerResponse, name: string): Promise<void> {
		const rel = path.join('logos', name);
		const dirs = [path.join(o.dataDir, 'current'), path.join(o.staticDir, 'default')];
		for (const d of dirs) if (await sendFile(res, path.join(d, rel))) return;
		send(res, 404, 'not found');
	}

	async function handleStatic(res: ServerResponse, rel: string): Promise<void> {
		const file = safeJoin(o.staticDir, rel);
		if (!file || !(await sendFile(res, file))) send(res, 404, 'not found');
	}

	async function route(req: IncomingMessage, res: ServerResponse): Promise<void> {
		const p = (req.url ?? '/').split('?')[0];
		if (req.method === 'POST' && p === '/action') return handleAction(req, res);
		if (req.method !== 'GET') return send(res, 404, 'not found');
		if (p === '/events') return handleEvents(req, res);
		if (p === '/state') return send(res, 200, JSON.stringify(state), 'application/json', true);
		const page = p === '/bug' ? 'bug.html' : p === '/control' ? 'control.html' : null;
		if (page) {
			if (!(await sendFile(res, path.join(o.staticDir, page), true))) send(res, 404, 'not found');
			return;
		}
		if (p === '/logos/home.png' || p === '/logos/away.png') return handleLogo(res, p.slice(7));
		if (p.startsWith('/static/')) return handleStatic(res, p.slice(8));
		send(res, 404, 'not found');
	}

	async function loadInitial(): Promise<void> {
		const saved = await loadState(o.dataDir);
		state = saved ? restoreState(saved) : packToGame(DEFAULT_PACK);
	}

	function listen(): Promise<number> {
		const srv = http.createServer((req, res) => {
			route(req, res).catch((err) => {
				log('scorebug: request failed', err);
				if (!res.headersSent) send(res, 500, 'error');
				else res.end();
			});
		});
		server = srv;
		return new Promise((resolve, reject) => {
			srv.once('error', reject);
			srv.listen(o.port, '127.0.0.1', () => {
				srv.off('error', reject);
				resolve((srv.address() as { port: number }).port);
			});
		});
	}

	function startTimers(): void {
		timers = [
			setInterval(() => dispatch({ type: 'tick' }), TICK_MS),
			setInterval(() => { if (state.clock.runningSince !== null) void save(); }, SAVE_MS),
			setInterval(() => clients.forEach((c) => c.write(':\n\n')), PING_MS),
		];
	}

	async function start(): Promise<number> {
		await loadInitial();
		const port = await listen();
		startTimers();
		return port;
	}

	async function stop(): Promise<void> {
		timers.forEach(clearInterval);
		timers = [];
		clients.forEach((c) => c.end());
		clients.clear();
		const srv = server;
		server = null;
		if (srv) await new Promise<void>((r) => { srv.close(() => r()); srv.closeAllConnections(); });
		if (saving) await saving;
		await save();
	}

	return { start, stop, dispatch, getState: () => state, onChange: (fn) => void listeners.push(fn) };
}
