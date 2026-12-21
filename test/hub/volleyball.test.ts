import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHub, type Hub } from '../../src/hub/server';
import { restoreState, type SavedState } from '../../src/hub/store';
import { BRANHAM } from '../../src/shared/constants';
import { DEFAULT_PACK } from '../../src/shared/gamepack';
import { VB_NFHS } from '../../src/shared/volleyball/constants';
import { freshVolleyball, newSet } from '../../src/shared/volleyball/rules';
import type { HubMeta, Team } from '../../src/shared/types';
import type { VbSet, VolleyballState } from '../../src/shared/volleyball/types';

const AWAY = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const PNG = Buffer.from('89504e470d0a1a0a', 'hex');

let tmp: string;
let hubs: Hub[] = [];
const packDir = () => path.join(tmp, 'pack');

beforeEach(async () => { tmp = await mkdtemp(path.join(os.tmpdir(), 'vb-')); });
afterEach(async () => {
	await Promise.all(hubs.map((h) => h.stop()));
	hubs = [];
	await rm(tmp, { recursive: true, force: true });
});

const act = (port: number, type: string) =>
	fetch(`http://127.0.0.1:${port}/action`, { method: 'POST', body: JSON.stringify({ type }), headers: { 'Content-Type': 'application/json' } });

async function dropVolleyball(): Promise<void> {
	const away = { name: 'WILLOW GLEN', short: 'WG', color: '#112233', dark: '#001122', accent: '#ffffff', logo: null };
	const pack = { version: 2, sport: 'volleyball', design: 'c', title: 'Branham volleyball', rules: { bestOf: 3 }, teams: { home: DEFAULT_PACK.teams.home, away } };
	await mkdir(path.join(packDir(), 'logos'), { recursive: true });
	await writeFile(path.join(packDir(), 'game.json'), JSON.stringify(pack));
	await writeFile(path.join(packDir(), 'logos', 'home.png'), PNG);
}

describe('volleyball pack flow', () => {
	it('prompts with the sport and loads a volleyball game', async () => {
		const hub = createHub({ dataDir: path.join(tmp, 'data'), packDir: packDir(), staticDir: path.join(tmp, 'static'), port: 0, log: () => {}, packPollMs: 40 });
		hubs.push(hub);
		let meta: HubMeta | null = null;
		hub.onChange((_s, m) => { meta = m; });
		const port = await hub.start();
		await dropVolleyball();
		await vi.waitFor(() => expect((meta as HubMeta | null)?.pendingSport).toBe('volleyball'));
		await act(port, 'loadPack');
		await vi.waitFor(() => expect((meta as HubMeta | null)?.pendingPack).toBeNull());
		const state = hub.getState() as unknown as VolleyballState;
		expect(state.sport).toBe('volleyball');
		expect(state.rules.bestOf).toBe(3);
		expect(state.teams.away.name).toBe('WILLOW GLEN');
	});
});

const rallies = (home: number, away: number): Team[] => [...Array<Team>(home).fill('home'), ...Array<Team>(away).fill('away')];
const done = (): VbSet => ({ ...newSet('home'), log: rallies(25, 20) });

function savedGame(patch: Partial<VolleyballState>): SavedState {
	const base = freshVolleyball({ ...VB_NFHS }, { home: BRANHAM, away: AWAY }, 'c');
	const sets = [done(), done(), { ...newSet('home'), serve: 'away' as Team, log: rallies(18, 18) }];
	const state: VolleyballState = { ...base, sets, cur: 2, clock: { remainingMs: 45000, runningSince: 4000 }, ...patch };
	return JSON.parse(JSON.stringify({ savedAt: 10000, state })) as SavedState;
}

const restored = (saved: SavedState): VolleyballState => restoreState(saved) as unknown as VolleyballState;

describe('volleyball restore', () => {
	it('keeps sets and serve, drops a running timeout and pauses the clock', () => {
		const saved = savedGame({ timeout: 'home' });
		const r = restored(saved);
		expect(r.sets).toEqual((saved.state as VolleyballState).sets);
		expect(r.sets[2].log).toHaveLength(36);
		expect(r.sets[2].serve).toBe('away');
		expect(r.cur).toBe(2);
		expect(r.timeout).toBeNull();
		expect(r.clock).toEqual({ remainingMs: 39000, runningSince: null });
	});
	it('keeps a play state with no timeout as the shared restore leaves it', () => {
		const r = restored(savedGame({ timeout: null }));
		expect(r.timeout).toBeNull();
		expect(r.clock).toEqual({ remainingMs: 39000, runningSince: null });
	});
	it('a break keeps its countdown, paused', () => {
		const sets = [done(), done(), { ...newSet('home'), log: rallies(25, 10) }];
		const r = restored(savedGame({ sets, timeout: null, clock: { remainingMs: 120000, runningSince: 4000 } }));
		expect(r.clock).toEqual({ remainingMs: 114000, runningSince: null });
		expect(r.sets).toHaveLength(3);
	});
});

describe('volleyball saved file shape', () => {
	const bad = (patch: Record<string, unknown>): SavedState => savedGame(patch as Partial<VolleyballState>);
	it.each<[string, Record<string, unknown>, string]>([
		['sets a string', { sets: 'x' }, 'state.json has no sets'],
		['sets empty', { sets: [] }, 'state.json has no sets'],
		['cur past the sets', { cur: 7 }, 'state.json has no current set'],
		['cur not a number', { cur: 'a' }, 'state.json has no current set'],
		['a set without a log', { sets: [{ first: 'home', to: {}, subs: {} }], cur: 0 }, 'state.json has no set log'],
		['rules missing', { rules: undefined }, 'state.json has no rules'],
		['rules empty', { rules: {} }, 'state.json has no rules.bestOf'],
		['a rule out of range', { rules: { ...VB_NFHS, setPts: 500 } }, 'state.json has no usable rules: rules.setPts must be 5-50'],
		['bestOf not a choice', { rules: { ...VB_NFHS, bestOf: 4 } }, 'state.json has no usable rules: rules.bestOf must be 3 or 5'],
		['timeouts empty', { sets: [{ ...done(), to: {} }], cur: 0 }, 'state.json has no set timeouts or subs'],
		['subs not numbers', { sets: [{ ...done(), subs: { home: '1', away: 0 } }], cur: 0 }, 'state.json has no set timeouts or subs'],
		['a log entry not a team', { sets: [{ ...done(), log: ['home', 'x'] }], cur: 0 }, 'state.json has no set log'],
		['first not a team', { sets: [{ ...done(), first: null }], cur: 0 }, 'state.json has no first server'],
		['serve not a team', { sets: [{ ...done(), serve: 'x' }], cur: 0 }, 'state.json has no set server'],
		['cur past bestOf', { sets: [done(), done(), done(), done()], cur: 3, rules: { ...VB_NFHS, bestOf: 3 } }, 'state.json has no current set'],
		['timeout not a team', { timeout: 'x' }, 'state.json has no timeout team'],
		['hist not a mode', { hist: 'maybe' }, 'state.json has no set score mode'],
		['pending missing', { pending: undefined }, 'state.json has no pending'],
		['pending name not text', { pending: { home: 1, away: '' } }, 'state.json has no home pending name'],
	])('throws when %s', (_name, patch, message) => {
		expect(() => restoreState(bad(patch))).toThrow(message);
	});
	it('accepts a good file', () => {
		expect(() => restoreState(savedGame({}))).not.toThrow();
	});
});
