import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { dataDir, packDir } from '../../src/hub/paths';
import { saveState, loadState, restoreState } from '../../src/hub/store';
import { freshGame } from '../../src/shared/rules';
import { BRANHAM, NFHS } from '../../src/shared/constants';
import { freshSoccerGame } from '../../src/shared/soccer/rules';
import { SOCCER_NFHS } from '../../src/shared/constants';
import type { GameState, SoccerState, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'VISITORS', short: 'VIS', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const game = (): GameState => freshGame(NFHS, { home: BRANHAM, away: AWAY }, 'b');

describe('paths', () => {
	it('mac data dir', () => {
		expect(dataDir('darwin', '/Users/op', {})).toBe('/Users/op/Library/Application Support/Branham Scorebug');
	});
	it('windows data dir uses APPDATA', () => {
		const d = dataDir('win32', 'C:\\Users\\op', { APPDATA: 'C:\\Users\\op\\AppData\\Roaming' });
		expect(d.endsWith('Roaming\\Branham Scorebug')).toBe(true);
	});
	it('windows falls back to AppData\\Roaming under home', () => {
		expect(dataDir('win32', 'C:\\Users\\op', {})).toBe('C:\\Users\\op\\AppData\\Roaming\\Branham Scorebug');
	});
	it('linux uses XDG_CONFIG_HOME or ~/.config', () => {
		expect(dataDir('linux', '/home/op', { XDG_CONFIG_HOME: '/x' })).toBe('/x/Branham Scorebug');
		expect(dataDir('linux', '/home/op', {})).toBe('/home/op/.config/Branham Scorebug');
	});
	it('pack dir follows the home shape', () => {
		expect(packDir('/Users/op')).toBe('/Users/op/Documents/Branham Scorebug Game');
		expect(packDir('C:\\Users\\op')).toBe('C:\\Users\\op\\Documents\\Branham Scorebug Game');
	});
});

describe('store', () => {
	let dir: string;
	beforeEach(async () => { dir = await mkdtemp(tmpdir() + sep); });
	afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

	it('round-trips and leaves no temp file', async () => {
		const g = game();
		await saveState(dir, g, 5000);
		expect(await loadState(dir)).toEqual({ savedAt: 5000, state: g });
		expect(await readdir(dir)).toEqual(['state.json']);
	});
	it('creates a missing directory', async () => {
		const sub = join(dir, 'a', 'b');
		await saveState(sub, game(), 1);
		expect((await loadState(sub))?.savedAt).toBe(1);
	});
	it('rejects when the directory cannot be created', async () => {
		const file = join(dir, 'f');
		await writeFile(file, 'x');
		await expect(saveState(join(file, 'sub'), game(), 1)).rejects.toThrow();
	});
	it('loads null when missing, corrupt or malformed', async () => {
		expect(await loadState(dir)).toBeNull();
		await writeFile(join(dir, 'state.json'), '{not json');
		expect(await loadState(dir)).toBeNull();
		await writeFile(join(dir, 'state.json'), JSON.stringify({ savedAt: 1 }));
		expect(await loadState(dir)).toBeNull();
		await writeFile(join(dir, 'state.json'), JSON.stringify({ savedAt: 1, state: { version: 2 } }));
		expect(await loadState(dir)).toBeNull();
		await writeFile(join(dir, 'state.json'), JSON.stringify({ savedAt: '1', state: game() }));
		expect(await loadState(dir)).toBeNull();
	});
});

describe('restoreState', () => {
	it('pauses a running clock at the time it showed when saved', () => {
		const g = game();
		g.clock = { remainingMs: 300000, runningSince: 4000 };
		const out = restoreState({ savedAt: 10000, state: g });
		expect(out.clock).toEqual({ remainingMs: 294000, runningSince: null });
		expect(g.clock.runningSince).toBe(4000);
	});
	it('never goes below zero', () => {
		const g = game();
		g.clock = { remainingMs: 1000, runningSince: 0 };
		expect(restoreState({ savedAt: 9000, state: g }).clock.remainingMs).toBe(0);
	});
	it('leaves a stopped clock alone', () => {
		const g = game();
		g.clock = { remainingMs: 777, runningSince: null };
		expect(restoreState({ savedAt: 9000, state: g }).clock).toEqual({ remainingMs: 777, runningSince: null });
	});
	it('clears a showing note timer', () => {
		const g = game();
		g.note = { text: 'Hi', team: 'home', until: 12345 };
		const out = restoreState({ savedAt: 1, state: g });
		expect(out.note).toEqual({ text: 'Hi', team: 'home', until: null });
		expect(g.note.until).toBe(12345);
	});
});

const soccer = (): SoccerState => freshSoccerGame(SOCCER_NFHS, { home: BRANHAM, away: AWAY }, 'c');

describe('soccer state saving', () => {
	let dir: string;
	beforeEach(async () => { dir = await mkdtemp(tmpdir() + sep); });
	afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

	it('restores a shootout with kicks, first kicker, reds and period, and pauses the clock', async () => {
		const g = soccer();
		g.period = 'PK';
		g.scores.away.pk = ['make', 'miss'];
		g.scores.home.pk = ['make'];
		g.scores.away.reds = 1;
		g.pkFirst = 'away';
		g.pending.home = '8 J. SMITH';
		g.clock = { remainingMs: 300000, runningSince: 4000 };
		await saveState(dir, g, 10000);
		const saved = await loadState(dir);
		if (!saved) throw new Error('not loaded');
		const out = restoreState(saved) as SoccerState;
		expect(out.period).toBe('PK');
		expect(out.scores.away.pk).toEqual(['make', 'miss']);
		expect(out.scores.home.pk).toEqual(['make']);
		expect(out.scores.away.reds).toBe(1);
		expect(out.pkFirst).toBe('away');
		expect(out.pending.home).toBe('8 J. SMITH');
		expect(out.clock).toEqual({ remainingMs: 294000, runningSince: null });
	});
	it('fails the shape check for damaged soccer parts', () => {
		const pk = soccer();
		(pk.scores.home as unknown as { pk: unknown }).pk = 'x';
		expect(() => restoreState({ savedAt: 1, state: pk })).toThrow();
		const period = soccer();
		(period as unknown as { period: unknown }).period = 3;
		expect(() => restoreState({ savedAt: 1, state: period })).toThrow();
		const pending = soccer();
		(pending as unknown as { pending: unknown }).pending = { home: 1, away: '' };
		expect(() => restoreState({ savedAt: 1, state: pending })).toThrow();
	});
	it('restores a basketball state.json written by main, equal to what was saved with a paused clock', async () => {
		const g = game();
		g.clock = { remainingMs: 300000, runningSince: 4000 };
		const fixture = JSON.stringify({ savedAt: 10000, state: g });
		await writeFile(join(dir, 'state.json'), fixture);
		const saved = await loadState(dir);
		if (!saved) throw new Error('not loaded');
		expect(restoreState(saved)).toEqual({ ...g, clock: { remainingMs: 294000, runningSince: null }, note: { ...g.note, until: null } });
	});
});
