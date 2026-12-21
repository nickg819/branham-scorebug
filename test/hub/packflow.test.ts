import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHub, type Hub } from '../../src/hub/server';
import type { SwapFs } from '../../src/hub/packwatch';
import { DEFAULT_PACK } from '../../src/shared/gamepack';
import { asBasketball } from './basketball-hub';
import type { BasketballState, GameState, HubMessage, HubMeta } from '../../src/shared/types';

let tmp: string;
let hubs: Hub[] = [];
const PNG = Buffer.from('89504e470d0a1a0a', 'hex');
const packDir = () => path.join(tmp, 'pack');
const dataDir = () => path.join(tmp, 'data');

function make(extra: { packPollMs?: number; packFs?: SwapFs } = { packPollMs: 40 }): Hub {
	const hub = createHub({ dataDir: dataDir(), packDir: packDir(), staticDir: path.join(tmp, 'static'), port: 0, log: () => {}, ...extra });
	hubs.push(hub);
	return hub;
}

async function dropPack(title = 'Branham vs Eagles', logo: Buffer = PNG, color = '#112233'): Promise<void> {
	const away = { name: 'EAGLES', short: 'EAG', color, dark: '#001122', accent: '#ffffff', logo: 'logos/away.png' };
	await mkdir(path.join(packDir(), 'logos'), { recursive: true });
	await writeFile(path.join(packDir(), 'game.json'), JSON.stringify({ ...DEFAULT_PACK, title, teams: { home: DEFAULT_PACK.teams.home, away } }));
	await writeFile(path.join(packDir(), 'logos', 'home.png'), PNG);
	await writeFile(path.join(packDir(), 'logos', 'away.png'), logo);
}

function metaWatcher(hub: Hub): { latest: () => HubMeta | null; count: () => number } {
	let last: HubMeta | null = null;
	let n = 0;
	hub.onChange((_s, m) => { last = m; n += 1; });
	return { latest: () => last, count: () => n };
}

beforeEach(async () => { tmp = await mkdtemp(path.join(os.tmpdir(), 'pf-')); });
afterEach(async () => {
	await Promise.all(hubs.map((h) => h.stop()));
	hubs = [];
	await rm(tmp, { recursive: true, force: true });
});

const url = (port: number, p: string) => `http://127.0.0.1:${port}${p}`;
const act = (port: number, type: string) =>
	fetch(url(port, '/action'), { method: 'POST', body: JSON.stringify({ type }), headers: { 'Content-Type': 'application/json' } });

describe('pack flow', () => {
	it('prompts for a dropped pack and leaves the score alone', async () => {
		const hub = asBasketball(make());
		const w = metaWatcher(hub);
		await hub.start();
		hub.dispatch({ type: 'score', team: 'home', delta: 3 });
		await dropPack();
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toEqual({ title: 'Branham vs Eagles' }));
		expect(hub.getState().scores.home.score).toBe(3);
		expect(w.latest()?.packErrors).toEqual([]);
	});

	it('loadPack resets scores, serves the new logo and clears the prompt', async () => {
		const hub = make();
		const w = metaWatcher(hub);
		const port = await hub.start();
		hub.dispatch({ type: 'score', team: 'home', delta: 3 });
		await dropPack();
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeTruthy());
		await act(port, 'loadPack');
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeNull());
		const s = (await (await fetch(url(port, '/state'))).json()) as BasketballState;
		expect(s.scores.home.score).toBe(0);
		expect(s.teams.away.name).toBe('EAGLES');
		const logo = await fetch(url(port, '/logos/away.png'));
		expect(Buffer.from(await logo.arrayBuffer()).equals(PNG)).toBe(true);
	});

	it('keeps the bug hidden on load and sends enter when it was visible', async () => {
		const hub = make();
		const w = metaWatcher(hub);
		const port = await hub.start();
		const msgs: HubMessage[] = [];
		const res = await fetch(url(port, '/events'));
		const reader = res.body!.getReader();
		void (async () => {
			const dec = new TextDecoder();
			for (;;) {
				const { value, done } = await reader.read();
				if (done) return;
				for (const p of dec.decode(value).split('\n\n')) if (p.startsWith('data: ')) msgs.push(JSON.parse(p.slice(6)) as HubMessage);
			}
		})();
		await dropPack();
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeTruthy());
		await act(port, 'loadPack');
		await vi.waitFor(() => expect(msgs.some((m) => m.kind === 'event' && m.event.type === 'enter')).toBe(true));
		hub.dispatch({ type: 'visible', value: false });
		await dropPack('Second game');
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toEqual({ title: 'Second game' }));
		await act(port, 'loadPack');
		await vi.waitFor(() => expect(hub.getState().teams.away.name).toBe('EAGLES'));
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeNull());
		expect(hub.getState().visible).toBe(false);
		await reader.cancel();
	});

	it('startSport keeps the teams, design and visibility, then uses the last pack for its sport', async () => {
		const hub = make();
		const w = metaWatcher(hub);
		const port = await hub.start();
		await dropPack();
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeTruthy());
		hub.dispatch({ type: 'startSport', sport: 'baseball' });
		await vi.waitFor(() => expect(hub.getState().sport).toBe('baseball'));
		expect(hub.getState().teams.away.name).not.toBe('EAGLES');
		expect(w.latest()?.pendingPack).toBeTruthy();
		hub.dispatch({ type: 'visible', value: false });
		hub.dispatch({ type: 'startSport', sport: 'basketball' });
		await vi.waitFor(() => expect(hub.getState().teams.away.name).toBe('EAGLES'));
		expect(hub.getState()).toMatchObject({ sport: 'basketball', visible: false });
		await act(port, 'visible');
		const { design } = hub.getState();
		hub.dispatch({ type: 'design', value: design === 'b' ? 'c' : 'b' });
		hub.dispatch({ type: 'startSport', sport: 'football' });
		await vi.waitFor(() => expect(hub.getState().sport).toBe('football'));
		expect(hub.getState()).toMatchObject({ visible: true, design: design === 'b' ? 'c' : 'b', teams: { away: { name: 'EAGLES' } } });
		hub.dispatch({ type: 'startSport', sport: 'basketball' });
		await vi.waitFor(() => expect(hub.getState().sport).toBe('basketball'));
		expect(hub.getState().teams.away.name).toBe('EAGLES');
	});

	it('dismissPack clears the prompt and the same pack does not return', async () => {
		const hub = make();
		const w = metaWatcher(hub);
		const port = await hub.start();
		await dropPack();
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeTruthy());
		await act(port, 'dismissPack');
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeNull());
		await new Promise((r) => setTimeout(r, 200));
		expect(w.latest()?.pendingPack).toBeNull();
		await dropPack('Changed');
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toEqual({ title: 'Changed' }));
	});

	it('does not prompt for a pack already loaded', async () => {
		const hub = make();
		const w = metaWatcher(hub);
		const port = await hub.start();
		await dropPack();
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeTruthy());
		await act(port, 'loadPack');
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeNull());
		await new Promise((r) => setTimeout(r, 200));
		expect(w.latest()?.pendingPack).toBeNull();
	});

	it('shows errors for a bad pack, changes nothing, and clears them when fixed or removed', async () => {
		const hub = make();
		const w = metaWatcher(hub);
		await hub.start();
		const before = hub.getState();
		await dropPack('Bad', PNG, 'red');
		await vi.waitFor(() => expect(w.latest()?.packErrors).toContain('teams.away.color must be #rrggbb'));
		expect(w.latest()?.pendingPack).toBeNull();
		expect(hub.getState()).toEqual(before);
		await dropPack('Good');
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toEqual({ title: 'Good' }));
		expect(w.latest()?.packErrors).toEqual([]);
		await rm(packDir(), { recursive: true, force: true });
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeNull());
	});

	it('broadcasts only when meta changes', async () => {
		const hub = make();
		const w = metaWatcher(hub);
		await hub.start();
		await dropPack();
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeTruthy());
		const n = w.count();
		await new Promise((r) => setTimeout(r, 250));
		expect(w.count()).toBe(n);
	});

	it('rebuilds state from current/ when state.json is gone', async () => {
		const hub = make();
		const w = metaWatcher(hub);
		const port = await hub.start();
		await dropPack();
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeTruthy());
		await act(port, 'loadPack');
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeNull());
		await hub.stop();
		await rm(path.join(dataDir(), 'state.json'), { force: true });
		const again = make({ packPollMs: 40 });
		await again.start();
		expect(again.getState().teams.away.name).toBe('EAGLES');
		expect(again.getState().teams.away.logo).toMatch(/^\/logos\/away\.png\?p=[0-9a-f]{8}$/);
	});

	it('does not load a pack that changed after the prompt; it re-prompts instead', async () => {
		const hub = make({ packPollMs: 400 }); // slow poll: the change must not be seen before loadPack arrives
		const w = metaWatcher(hub);
		const port = await hub.start();
		await dropPack('First');
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toEqual({ title: 'First' }));
		const before = hub.getState();
		await dropPack('Second');
		await act(port, 'loadPack');
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toEqual({ title: 'Second' }));
		expect(hub.getState()).toEqual(before);
		await act(port, 'loadPack');
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeNull());
		expect(hub.getState().teams.away.name).toBe('EAGLES');
	});

	it('surfaces a failed load, keeps the prompt and the old game', async () => {
		const { rename, rm: rmFs } = await import('node:fs/promises');
		const fs: SwapFs = { rename: (a, b) => (a.endsWith('current.tmp') ? Promise.reject(new Error('EPERM')) : rename(a, b)), rm: (t) => rmFs(t, { recursive: true, force: true }) };
		const hub = make({ packPollMs: 40, packFs: fs });
		const w = metaWatcher(hub);
		const port = await hub.start();
		await dropPack();
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeTruthy());
		await act(port, 'loadPack');
		await vi.waitFor(() => expect(w.latest()?.packErrors).toEqual(['Could not load the game pack: EPERM']));
		await new Promise((r) => setTimeout(r, 150));
		expect(w.latest()?.pendingPack).toEqual({ title: 'Branham vs Eagles' });
		expect(w.latest()?.packErrors).toHaveLength(1);
		expect(hub.getState().teams.away.name).not.toBe('EAGLES');
	});

	it('gives a re-made pack with new logo bytes a new logo URL', async () => {
		const hub = make();
		const w = metaWatcher(hub);
		const port = await hub.start();
		const loadDropped = async (logo: Buffer): Promise<string | null> => {
			await dropPack('Branham vs Eagles', logo);
			await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeTruthy());
			await act(port, 'loadPack');
			await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeNull());
			return hub.getState().teams.away.logo;
		};
		const first = await loadDropped(PNG);
		const second = await loadDropped(Buffer.concat([PNG, PNG]));
		expect(first).toMatch(/^\/logos\/away\.png\?p=[0-9a-f]{8}$/);
		expect(second).toMatch(/^\/logos\/away\.png\?p=[0-9a-f]{8}$/);
		expect(second).not.toBe(first);
		expect((await fetch(url(port, second ?? ''))).status).toBe(200);
	});

	it('defaults to a 2000 ms poll', async () => {
		const spy = vi.spyOn(globalThis, 'setInterval');
		const hub = make({});
		await hub.start();
		expect(spy.mock.calls.some((c) => c[1] === 2000)).toBe(true);
		spy.mockRestore();
	});
});

describe('soccer pack flow', () => {
	const dropSoccer = async (title = 'Branham soccer'): Promise<void> => {
		const away = { name: 'EAGLES', short: 'EAG', color: '#112233', dark: '#001122', accent: '#ffffff', logo: null };
		await mkdir(path.join(packDir(), 'logos'), { recursive: true });
		const pack = { ...DEFAULT_PACK, version: 2, sport: 'soccer', title, rules: { gameType: 'playoff', halfMin: 35 }, teams: { home: DEFAULT_PACK.teams.home, away } };
		await writeFile(path.join(packDir(), 'game.json'), JSON.stringify(pack));
		await writeFile(path.join(packDir(), 'logos', 'home.png'), PNG);
	};

	it('prompts with the sport, loads a soccer game and clears the sport', async () => {
		const hub = make();
		const w = metaWatcher(hub);
		const port = await hub.start();
		expect(hub.getState().sport).toBe('basketball');
		await dropSoccer();
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toEqual({ title: 'Branham soccer' }));
		expect(w.latest()?.pendingSport).toBe('soccer');
		await act(port, 'loadPack');
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeNull());
		expect(w.latest()?.pendingSport).toBeNull();
		expect(hub.getState().sport).toBe('soccer');
		expect(hub.getState().teams.away.name).toBe('EAGLES');
	});

	it('reports a basketball pack as pending basketball', async () => {
		const hub = make();
		const w = metaWatcher(hub);
		await hub.start();
		await dropPack();
		await vi.waitFor(() => expect(w.latest()?.pendingSport).toBe('basketball'));
	});

	it('keeps shootout kicks across a hub restart', async () => {
		const hub = make();
		const w = metaWatcher(hub);
		const port = await hub.start();
		await dropSoccer();
		await vi.waitFor(() => expect(w.latest()?.pendingPack).toBeTruthy());
		await act(port, 'loadPack');
		await vi.waitFor(() => expect(hub.getState().sport).toBe('soccer'));
		hub.dispatch({ type: 'setPeriod', id: 'PK' });
		hub.dispatch({ type: 'pk', team: 'away', result: 'make' });
		hub.dispatch({ type: 'pk', team: 'home', result: 'miss' });
		await hub.stop();
		hubs = [];
		const again = make();
		await again.start();
		const s = again.getState();
		if (s.sport !== 'soccer') throw new Error('not soccer');
		expect(s.period).toBe('PK');
		expect(s.scores.away.pk).toEqual(['make']);
		expect(s.scores.home.pk).toEqual(['miss']);
		expect(s.pkFirst).toBe('away');
	});
});
