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

beforeEach(async () => { tmp = await mkdtemp(path.join(os.tmpdir(), 'bb-')); });
afterEach(async () => {
	await Promise.all(hubs.map((h) => h.stop()));
	hubs = [];
	await rm(tmp, { recursive: true, force: true });
});

function make(): Hub {
	const hub = createHub({ dataDir: path.join(tmp, 'data'), packDir: packDir(), staticDir: path.join(tmp, 'static'), port: 0, log: () => {}, packPollMs: 40 });
	hubs.push(hub);
	return hub;
}

async function dropBaseball(): Promise<void> {
	const away = { name: 'EAGLES', short: 'EAG', color: '#112233', dark: '#001122', accent: '#ffffff', logo: null };
	await mkdir(path.join(packDir(), 'logos'), { recursive: true });
	const pack = { ...DEFAULT_PACK, version: 2, sport: 'baseball', title: 'Branham baseball', rules: { mode: 'softball', gameType: 'playoff' }, teams: { home: DEFAULT_PACK.teams.home, away } };
	await writeFile(path.join(packDir(), 'game.json'), JSON.stringify(pack));
	await writeFile(path.join(packDir(), 'logos', 'home.png'), PNG);
}

const act = (port: number, body: object) =>
	fetch(`http://127.0.0.1:${port}/action`, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });

describe('baseball in the hub', () => {
	it('prompts with the sport, loads the game and plays a pitch', async () => {
		const hub = make();
		let meta: HubMeta | null = null;
		hub.onChange((_s, m) => { meta = m; });
		const port = await hub.start();
		await dropBaseball();
		await vi.waitFor(() => expect(meta?.pendingPack).toEqual({ title: 'Branham baseball' }), PACK_WAIT);
		expect((meta as HubMeta | null)?.pendingSport).toBe('baseball');
		await act(port, { type: 'loadPack' });
		await vi.waitFor(() => expect(meta?.pendingPack).toBeNull(), PACK_WAIT);
		const s = hub.getState();
		expect(s.sport).toBe('baseball');
		expect(s.sport === 'baseball' && s.rules).toMatchObject({ mode: 'softball', gameType: 'playoff', tbInn: 10 });
		await act(port, { type: 'pitch', kind: 'ball' });
		const g = hub.getState();
		expect(g.sport === 'baseball' && g.balls).toBe(1);
	});
});
