import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHub, type Hub } from '../../src/hub/server';
import { DEFAULT_PACK } from '../../src/shared/gamepack';
import type { HubMeta } from '../../src/shared/types';

// loading a pack takes over a second when every test group runs at once
const PACK_WAIT = { timeout: 5000 };

let tmp: string;
let hubs: Hub[] = [];
const PNG = Buffer.from('89504e470d0a1a0a', 'hex');
const packDir = () => path.join(tmp, 'pack');

function make(): Hub {
	const hub = createHub({ dataDir: path.join(tmp, 'data'), packDir: packDir(), staticDir: path.join(tmp, 'static'), port: 0, log: () => {}, packPollMs: 40 });
	hubs.push(hub);
	return hub;
}

function watch(hub: Hub): () => HubMeta | null {
	let last: HubMeta | null = null;
	hub.onChange((_s, m) => { last = m; });
	return () => last;
}

async function dropFootball(rules: Record<string, unknown>): Promise<void> {
	const away = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
	const pack = { ...DEFAULT_PACK, version: 2, sport: 'football', title: 'Branham football', rules, teams: { home: DEFAULT_PACK.teams.home, away } };
	await mkdir(path.join(packDir(), 'logos'), { recursive: true });
	await writeFile(path.join(packDir(), 'game.json'), JSON.stringify(pack));
	await writeFile(path.join(packDir(), 'logos', 'home.png'), PNG);
}

beforeEach(async () => { tmp = await mkdtemp(path.join(os.tmpdir(), 'fb-')); });
afterEach(async () => {
	await Promise.all(hubs.map((h) => h.stop()));
	hubs = [];
	await rm(tmp, { recursive: true, force: true });
});

describe('football pack flow', () => {
	it('prompts with football and loads a football game', async () => {
		const hub = make();
		const meta = watch(hub);
		await hub.start();
		await dropFootball({ mode: 'flag' });
		await vi.waitFor(() => expect(meta()?.pendingPack).toEqual({ title: 'Branham football' }), PACK_WAIT);
		expect(meta()?.pendingSport).toBe('football');
		hub.dispatch({ type: 'loadPack' });
		await vi.waitFor(() => expect(hub.getState().sport).toBe('football'), PACK_WAIT);
		await vi.waitFor(() => expect(meta()?.pendingSport).toBeNull(), PACK_WAIT);
		const s = hub.getState();
		expect(s.sport === 'football' && s.rules.mode).toBe('flag');
	});

	it('plays on and keeps the game across a hub restart', async () => {
		const hub = make();
		const meta = watch(hub);
		await hub.start();
		await dropFootball({});
		await vi.waitFor(() => expect(meta()?.pendingPack).toBeTruthy(), PACK_WAIT);
		hub.dispatch({ type: 'loadPack' });
		await vi.waitFor(() => expect(hub.getState().sport).toBe('football'), PACK_WAIT);
		hub.dispatch({ type: 'touchdown', team: 'home', player: '8 J. SMITH' });
		hub.dispatch({ type: 'downBar', on: false });
		await hub.stop();
		hubs = [];
		const again = make();
		await again.start();
		const s = again.getState();
		if (s.sport !== 'football') throw new Error('not football');
		expect(s.scores.home.score).toBe(6);
		expect(s.ball.phase).toBe('try1');
		expect(s.downBar).toBe(false);
	});
});
