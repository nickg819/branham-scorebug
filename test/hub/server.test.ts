import http from 'node:http';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHub, type Hub } from '../../src/hub/server';
import { safeJoin } from '../../src/hub/staticfiles';
import type { BasketballState, GameState, HubMessage } from '../../src/shared/types';

let tmp: string;
let hubs: Hub[] = [];
const quiet = () => {};

function make(dataDir = tmp): Hub {
	const hub = createHub({ dataDir, packDir: path.join(tmp, 'pack'), staticDir: path.join(tmp, 'static'), port: 0, log: quiet });
	hubs.push(hub);
	return hub;
}

beforeEach(async () => {
	tmp = await mkdtemp(path.join(os.tmpdir(), 'hub-'));
});

afterEach(async () => {
	await Promise.all(hubs.map((h) => h.stop()));
	hubs = [];
	await rm(tmp, { recursive: true, force: true });
});

const url = (port: number, p: string) => `http://127.0.0.1:${port}${p}`;
const post = (port: number, body: string) =>
	fetch(url(port, '/action'), { method: 'POST', body, headers: { 'Content-Type': 'application/json' } });

// raw request: no client-side path normalizing, caller controls headers
function raw(port: number, p: string, headers: Record<string, string> = {}, method = 'GET', body?: string): Promise<number> {
	return new Promise((resolve, reject) => {
		const req = http.request({ host: '127.0.0.1', port, path: p, method, headers }, (res) => {
			res.resume();
			res.on('end', () => resolve(res.statusCode ?? 0));
		});
		req.on('error', reject);
		req.end(body);
	});
}
const getState = async (port: number) => (await (await fetch(url(port, '/state'))).json()) as BasketballState;

async function readMessages(res: Response, count: number): Promise<HubMessage[]> {
	const reader = res.body!.getReader();
	const dec = new TextDecoder();
	const out: HubMessage[] = [];
	let buf = '';
	while (out.length < count) {
		const { value, done } = await reader.read();
		if (done) break;
		buf += dec.decode(value, { stream: true });
		const parts = buf.split('\n\n');
		buf = parts.pop() ?? '';
		for (const p of parts) if (p.startsWith('data: ')) out.push(JSON.parse(p.slice(6)) as HubMessage);
	}
	await reader.cancel();
	return out;
}

describe('hub server', () => {
	it('serves the default game on /state', async () => {
		const port = await make().start();
		const res = await fetch(url(port, '/state'));
		expect(res.headers.get('cache-control')).toBe('no-store');
		const s = (await res.json()) as BasketballState;
		expect(s.teams.home.name).toBe('BRANHAM');
		expect(s.scores.home.score).toBe(0);
	});

	it('applies POST /action', async () => {
		const port = await make().start();
		const res = await post(port, JSON.stringify({ type: 'score', team: 'home', delta: 2 }));
		expect(res.status).toBe(204);
		expect((await getState(port)).scores.home.score).toBe(2);
	});

	it('rejects bad action bodies with 400', async () => {
		const port = await make().start();
		expect((await post(port, '{nope')).status).toBe(400);
		expect((await post(port, JSON.stringify({ team: 'home' }))).status).toBe(400);
		expect((await post(port, 'x'.repeat(70_000))).status).toBe(400);
	});

	it('streams state, then event and state after a score', async () => {
		const port = await make().start();
		const res = await fetch(url(port, '/events'));
		expect(res.headers.get('content-type')).toBe('text/event-stream');
		const pending = readMessages(res, 3);
		await new Promise((r) => setTimeout(r, 50));
		await post(port, JSON.stringify({ type: 'score', team: 'home', delta: 2 }));
		const msgs = await pending;
		expect(msgs.map((m) => m.kind)).toEqual(['state', 'event', 'state']);
		const first = msgs[0];
		if (first.kind !== 'state') throw new Error('expected state');
		expect(first.meta.pendingPack).toBeNull();
		expect(typeof first.meta.serverNow).toBe('number');
		expect(msgs[1]).toEqual({ kind: 'event', event: { type: 'scored', team: 'home', from: 0, to: 2 } });
	});

	it('blocks path traversal under /static', async () => {
		await mkdir(path.join(tmp, 'static'), { recursive: true });
		await writeFile(path.join(tmp, 'static', 'ok.txt'), 'inside');
		await writeFile(path.join(tmp, 'secret.txt'), 'outside');
		const port = await make().start();
		expect(await raw(port, '/static/ok.txt')).toBe(200);
		for (const p of ['/static/..%2fsecret.txt', '/static/..%5csecret.txt', '/static/%2e%2e/secret.txt', '/static/../secret.txt', '/static/%2e%2e%2fsecret.txt']) {
			expect(await raw(port, p), p).toBe(404);
		}
	});

	it('safeJoin stays inside the root', () => {
		const root = path.join(tmp, 'static');
		expect(safeJoin(root, 'a/b.css')).toBe(path.join(root, 'a', 'b.css'));
		expect(safeJoin(root, '../x')).toBeNull();
		expect(safeJoin(root, '..%2fx')).toBeNull();
		expect(safeJoin(root, '%2e%2e/x')).toBeNull();
		expect(safeJoin(root, '..\\x')).toBeNull();
		expect(safeJoin(root, '%zz')).toBeNull();
		expect(safeJoin(root, '')).toBeNull();
	});

	it('guards Host, Origin and content type', async () => {
		const port = await make().start();
		const json = { 'Content-Type': 'application/json' };
		const body = JSON.stringify({ type: 'score', team: 'home', delta: 1 });
		expect(await raw(port, '/action', { ...json, Host: 'evil.test' }, 'POST', body)).toBe(403);
		expect(await raw(port, '/action', { ...json, Origin: 'http://evil.test' }, 'POST', body)).toBe(403);
		expect(await raw(port, '/action', { 'Content-Type': 'text/plain' }, 'POST', body)).toBe(415);
		expect(await raw(port, '/state', { Host: 'evil.test' })).toBe(403);
		expect(await raw(port, '/events', { Host: 'evil.test' })).toBe(403);
		expect(await raw(port, '/action', { ...json, Origin: `http://localhost:${port}`, Host: `localhost:${port}` }, 'POST', body)).toBe(204);
		expect(await raw(port, '/action', { ...json, Origin: `http://127.0.0.1:${port}` }, 'POST', body)).toBe(204);
		expect((await getState(port)).scores.home.score).toBe(2);
	});

	it('rejects invalid actions', async () => {
		const port = await make().start();
		expect((await post(port, JSON.stringify({ type: 'tick' }))).status).toBe(400);
		expect((await post(port, JSON.stringify({ type: 'score', team: 'home', delta: 99 }))).status).toBe(400);
	});

	it('survives a throwing listener and still saves', async () => {
		const hub = make();
		hub.onChange(() => { throw new Error('boom'); });
		const port = await hub.start();
		expect((await post(port, JSON.stringify({ type: 'score', team: 'home', delta: 2 }))).status).toBe(204);
		await hub.stop();
		const again = make();
		expect((await getState(await again.start())).scores.home.score).toBe(2);
	});

	it('retries a failed save while the clock is stopped', async () => {
		const blocker = path.join(tmp, 'data');
		await writeFile(blocker, 'a file where the data dir should be');
		const logs: string[] = [];
		const hub = createHub({ dataDir: blocker, packDir: tmp, staticDir: tmp, port: 0, log: (m) => logs.push(m) });
		hubs.push(hub);
		await hub.start();
		hub.dispatch({ type: 'score', team: 'home', delta: 1 });
		await new Promise((r) => setTimeout(r, 1300));
		expect(logs.filter((m) => m.includes('save failed')).length).toBeGreaterThan(1);
	});

	it('drops disconnected SSE clients', async () => {
		const port = await make().start();
		const res = await fetch(url(port, '/events'));
		await res.body!.cancel();
		await new Promise((r) => setTimeout(r, 100));
		const hub = hubs[hubs.length - 1];
		hub.dispatch({ type: 'score', team: 'home', delta: 1 });
		expect((await getState(port)).scores.home.score).toBe(1);
	});

	it('serves static files and 404s missing pages', async () => {
		const { mkdir, writeFile } = await import('node:fs/promises');
		await mkdir(path.join(tmp, 'static'), { recursive: true });
		await writeFile(path.join(tmp, 'static', 'bug.html'), '<p>bug</p>');
		await writeFile(path.join(tmp, 'static', 'a.css'), 'a{}');
		const port = await make().start();
		const bug = await fetch(url(port, '/bug'));
		expect(await bug.text()).toBe('<p>bug</p>');
		expect(bug.headers.get('cache-control')).toBe('no-store');
		expect((await fetch(url(port, '/bug/'))).status).toBe(200);
		expect((await fetch(url(port, '/control'))).status).toBe(404);
		expect((await fetch(url(port, '/control/'))).status).toBe(404);
		const css = await fetch(url(port, '/static/a.css'));
		expect(css.headers.get('content-type')).toContain('text/css');
		expect((await fetch(url(port, '/nothing'))).status).toBe(404);
	});

	it('serves logos from the current pack, else default, else 404', async () => {
		const { mkdir, writeFile } = await import('node:fs/promises');
		const port = await make().start();
		expect((await fetch(url(port, '/logos/away.png'))).status).toBe(404);
		await mkdir(path.join(tmp, 'current', 'logos'), { recursive: true });
		await writeFile(path.join(tmp, 'current', 'logos', 'away.png'), 'png');
		expect(await (await fetch(url(port, '/logos/away.png'))).text()).toBe('png');
	});

	it('serves a two-link index at /', async () => {
		const { mkdir, writeFile } = await import('node:fs/promises');
		await mkdir(path.join(tmp, 'static'), { recursive: true });
		await writeFile(path.join(tmp, 'static', 'index.html'), '<a href="/bug">Bug</a><a href="/control">Control</a>');
		const port = await make().start();
		const res = await fetch(url(port, '/'));
		expect(res.status).toBe(200);
		expect(res.headers.get('content-type')).toContain('text/html');
		expect(await res.text()).toContain('href="/control"');
	});

	it('falls back to the pack game when state.json is shallow-valid but malformed', async () => {
		const { writeFile } = await import('node:fs/promises');
		await writeFile(path.join(tmp, 'state.json'), JSON.stringify({ savedAt: 1, state: { version: 1 } }));
		const logs: string[] = [];
		const hub = createHub({ dataDir: tmp, packDir: path.join(tmp, 'pack'), staticDir: tmp, port: 0, log: (m) => logs.push(m) });
		hubs.push(hub);
		await hub.start();
		expect(hub.getState().teams.home.name).toBe('BRANHAM');
		expect(hub.getState().clock.runningSince).toBeNull();
		expect(logs.some((m) => m.includes('state.json'))).toBe(true);
	});

	it('never saves over state.json when stopped before start finished', async () => {
		const { readFile } = await import('node:fs/promises');
		const a = make();
		const port = await a.start();
		await post(port, JSON.stringify({ type: 'score', team: 'home', delta: 7 }));
		await a.stop();
		const before = await readFile(path.join(tmp, 'state.json'), 'utf8');
		const b = make();
		const starting = b.start().catch(() => null);
		b.dispatch({ type: 'score', team: 'away', delta: 1 });
		await b.stop();
		await starting;
		expect(await readFile(path.join(tmp, 'state.json'), 'utf8')).toBe(before);
	});

	it('rejects start() with EADDRINUSE when the port is taken', async () => {
		const a = make();
		const port = await a.start();
		const b = createHub({ dataDir: path.join(tmp, 'b'), packDir: tmp, staticDir: tmp, port, log: quiet });
		hubs.push(b);
		await expect(b.start()).rejects.toMatchObject({ code: 'EADDRINUSE' });
	});

	it('keeps the score across stop and restart', async () => {
		const a = make();
		const port = await a.start();
		await post(port, JSON.stringify({ type: 'score', team: 'home', delta: 3 }));
		await a.stop();
		const b = make();
		const port2 = await b.start();
		expect((await getState(port2)).scores.home.score).toBe(3);
	});

	it('ticks the clock and notifies onChange', async () => {
		let t = 1000;
		const hub = createHub({ dataDir: tmp, packDir: tmp, staticDir: tmp, port: 0, log: quiet, now: () => t });
		hubs.push(hub);
		let changes = 0;
		hub.onChange(() => changes++);
		await hub.start();
		hub.dispatch({ type: 'clockSet', ms: 500 });
		hub.dispatch({ type: 'clockToggle' });
		t = 2000;
		await new Promise((r) => setTimeout(r, 250));
		expect(hub.getState().clock.runningSince).toBeNull();
		expect(hub.getState().clock.remainingMs).toBe(0);
		expect(changes).toBeGreaterThan(2);
	});
});
