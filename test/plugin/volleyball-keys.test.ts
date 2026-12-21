import { mkdirSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createHub, type Hub } from '../../src/hub/server';
import { saveState } from '../../src/hub/store';
import { BRANHAM, NEUTRAL_COLORS, NFHS, SOCCER_NFHS } from '../../src/shared/constants';
import { freshGame } from '../../src/shared/rules';
import { freshSoccerGame } from '../../src/shared/soccer/rules';
import type { GameState, Team, TeamInfo } from '../../src/shared/types';
import { VB_NFHS } from '../../src/shared/volleyball/constants';
import { freshVolleyball, newSet } from '../../src/shared/volleyball/rules';
import type { VbSet, VolleyballState } from '../../src/shared/volleyball/types';
import { actionFor, keySpecFor, pressKey, type KeyKind, type KeySettings } from '../../src/plugin/keys';

const WG: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#a9152b', dark: '#55000f', accent: '#fec64f', logo: null };
const teams = { home: BRANHAM, away: WG };

const rallies = (home: number, away: number): Team[] => [...Array<Team>(away).fill('away'), ...Array<Team>(home).fill('home')];
const setOf = (home: number, away: number, patch: Partial<VbSet> = {}): VbSet => ({ ...newSet('home'), log: rallies(home, away), ...patch });

const at = (sets: VbSet[], patch: Partial<VolleyballState> = {}): VolleyballState =>
	({ ...freshVolleyball(VB_NFHS, teams, 'c'), sets, cur: sets.length - 1, ...patch });

const WON = setOf(25, 19);
const LOST = setOf(19, 25);
// set 3, Branham 19-17 and serving, the visitors have used one timeout and 15 of 18 subs
const demo = (patch: Partial<VolleyballState> = {}): VolleyballState =>
	at([WON, LOST, setOf(19, 17, { to: { home: 0, away: 1 }, subs: { home: 0, away: 15 } })], patch);

const face = (kind: KeyKind, set: KeySettings, s: GameState = demo(), now = 0) => keySpecFor(kind, set, s, now);

describe('volleyball faces', () => {
	it('score shows the set score and the step', () => {
		expect(face('score', { team: 'home', delta: 1 })).toMatchObject({ top: 'BHS', main: '+1', bottom: '19' });
		expect(face('score', { team: 'away', delta: '-1' })).toMatchObject({ top: 'WG', main: '-1', bottom: '17' });
		expect(face('score', { team: 'home', delta: 2 })).toMatchObject({ top: 'SCORE', main: '?', bottom: 'USE +1/-1' });
	});
	it('timeout shows the timeouts left this set', () => {
		expect(face('timeout', { team: 'away' })).toMatchObject({ top: 'WG', main: 'TO', bottom: '1' });
		expect(face('timeout', { team: 'home' })).toMatchObject({ top: 'BHS', main: 'TO', bottom: '2' });
	});
	it('clock shows the set, the timeout countdown or the break countdown', () => {
		expect(face('clock', {}).main).toBe('SET 3');
		const running = { remainingMs: 60_000, runningSince: 18_000 };
		const timeout = demo({ timeout: 'away', clock: running });
		expect(face('clock', {}, timeout, 36_000)).toMatchObject({ main: '0:42', bottom: 'RUNNING' });
		const brk = at([WON], { clock: { remainingMs: 180_000, runningSince: null } });
		expect(face('clock', {}, brk)).toMatchObject({ main: '3:00', bottom: 'STOPPED' });
	});
	it('period starts the next set between sets, ends a timeout, and is gray during play', () => {
		expect(face('period', {}, at([WON]))).toMatchObject({ top: 'NEXT', main: 'SET 2', bg: '#1f7a3a' });
		expect(face('period', {})).toMatchObject({ top: 'NEXT', main: 'SET 4', bottom: 'AFTER SET 3', bg: '#2a2b30' });
		const timeout = { ...demo(), timeout: 'away' as const, clock: { remainingMs: 60_000, runningSince: 18_000 } };
		expect(face('period', {}, timeout, 36_000)).toMatchObject({ top: 'WG TO', main: 'END', bottom: '0:42', bg: '#1f7a3a' });
		expect(actionFor('period', {}, 'volleyball', timeout)).toEqual({ type: 'clockToggle' });
		expect(actionFor('period', {}, 'volleyball', demo())).toEqual({ type: 'period', step: 1 });
	});
	it('call shows the team and the call', () => {
		expect(face('call', { team: 'home', call: 'ace' })).toMatchObject({ top: 'BHS', main: 'ACE' });
		expect(face('call', { team: 'away', call: 'block' })).toMatchObject({ top: 'WG', main: 'BLOCK' });
	});
	it('card shows the card in its color', () => {
		expect(face('vbCard', { team: 'home', vbCard: 'yellow' })).toMatchObject({ top: 'BHS', main: 'YELLOW', highlight: '#f7d117' });
		expect(face('vbCard', { team: 'away', vbCard: 'red' })).toMatchObject({ top: 'WG', main: 'RED', highlight: '#e0262f' });
	});
	it('every card has a label short enough to fit a key', () => {
		for (const k of ['yellow', 'red', 'dq', 'delayW', 'delayP'] as const) {
			const f = face('vbCard', { team: 'home', vbCard: k });
			expect(f.main.length).toBeLessThanOrEqual(7);
			expect(f.highlight).toBeTruthy();
		}
		expect(face('vbCard', { team: 'home', vbCard: 'dq' }).main).toBe('DQ');
		expect(face('vbCard', { team: 'home', vbCard: 'delayW' })).toMatchObject({ main: 'WARNING', bottom: 'DELAY' });
		expect(face('vbCard', { team: 'home', vbCard: 'delayP' })).toMatchObject({ main: 'PENALTY', bottom: 'DELAY' });
	});
	it('sub shows the substitutions used', () => {
		expect(face('sub', { team: 'away', step: 1 })).toMatchObject({ top: 'WG SUB', main: '+1', bottom: '15/18' });
		expect(face('sub', { team: 'home', step: '-1' })).toMatchObject({ main: '-1', bottom: '0/18' });
	});
	it('serve lights for the serving team only', () => {
		expect(face('serve', { team: 'home' }).highlight).toBe('#ffffff');
		expect(face('serve', { team: 'away' }).highlight).toBeUndefined();
	});
	it('a key with no team, call, card or step yet shows a placeholder', () => {
		expect(face('call', {})).toMatchObject({ top: 'CALL', main: '?' });
		expect(face('call', { team: 'home' })).toMatchObject({ top: 'CALL', main: '?' });
		expect(face('vbCard', { team: 'home' })).toMatchObject({ top: 'CARD', main: '?' });
		expect(face('sub', { team: 'home' })).toMatchObject({ top: 'SUB', main: '?' });
		expect(face('serve', {})).toMatchObject({ top: 'SERVE', main: '?' });
	});
});

describe('volleyball keys on another sport', () => {
	const others = (): GameState[] => [freshGame(NFHS, { home: BRANHAM, away: { ...WG, ...NEUTRAL_COLORS } }, 'b'), freshSoccerGame(SOCCER_NFHS, teams, 'b')];
	it.each(['call', 'vbCard', 'sub', 'serve'] as KeyKind[])('%s draws the inert face', (kind) => {
		for (const s of others()) expect(face(kind, { team: 'home' }, s)).toMatchObject({ top: 'VOLLEYBALL', main: '-', bg: '#2a2b30' });
	});
	it('presses nothing there', () => {
		for (const s of others()) expect(actionFor('call', { team: 'home', call: 'ace' }, s.sport, s)).toBeNull();
	});
});

describe('volleyball actions', () => {
	it('maps each key to its action', () => {
		expect(actionFor('score', { team: 'home', delta: 1 }, 'volleyball')).toEqual({ type: 'point', team: 'home' });
		expect(actionFor('score', { team: 'home', delta: '-1' }, 'volleyball')).toEqual({ type: 'unpoint', team: 'home' });
		expect(actionFor('score', { team: 'home', delta: 2 }, 'volleyball')).toBeNull();
		expect(actionFor('timeout', { team: 'away' }, 'volleyball')).toEqual({ type: 'teamTimeout', team: 'away' });
		expect(actionFor('period', {}, 'volleyball')).toEqual({ type: 'period', step: 1 });
		expect(actionFor('clock', {}, 'volleyball')).toEqual({ type: 'clockToggle' });
		expect(actionFor('call', { team: 'home', call: 'kill' }, 'volleyball')).toEqual({ type: 'vbCall', team: 'home', call: 'kill', player: '' });
		expect(actionFor('vbCard', { team: 'away', vbCard: 'dq' }, 'volleyball'))
			.toEqual({ type: 'vbCard', team: 'away', kind: 'dq', player: '', coach: false });
		expect(actionFor('serve', { team: 'away' }, 'volleyball')).toEqual({ type: 'serve', team: 'away' });
	});
	it('sub takes the step as a number or as the text the inspector sends', () => {
		expect(actionFor('sub', { team: 'home', step: 1 }, 'volleyball')).toEqual({ type: 'sub', team: 'home', step: 1 });
		expect(actionFor('sub', { team: 'home', step: '1' }, 'volleyball')).toEqual({ type: 'sub', team: 'home', step: 1 });
		expect(actionFor('sub', { team: 'away', step: '-1' }, 'volleyball')).toEqual({ type: 'sub', team: 'away', step: -1 });
		expect(actionFor('sub', { team: 'away', step: '2' as never }, 'volleyball')).toBeNull();
		expect(actionFor('sub', { team: 'away' }, 'volleyball')).toBeNull();
	});
	it('an incomplete or out of range key sends nothing', () => {
		expect(actionFor('call', { team: 'home' }, 'volleyball')).toBeNull();
		expect(actionFor('call', { call: 'ace' }, 'volleyball')).toBeNull();
		expect(actionFor('vbCard', { team: 'home' }, 'volleyball')).toBeNull();
		expect(actionFor('serve', {}, 'volleyball')).toBeNull();
	});
	it('a key that shows a call sends the same call', () => {
		for (const call of ['ace', 'kill', 'block'] as const) {
			const set = { team: 'home', call } as const;
			expect(face('call', set).main).toBe(call.toUpperCase());
			expect(actionFor('call', set, 'volleyball')).toMatchObject({ call });
		}
		for (const vbCard of ['yellow', 'red', 'dq', 'delayW', 'delayP'] as const) {
			expect(actionFor('vbCard', { team: 'home', vbCard }, 'volleyball')).toMatchObject({ kind: vbCard });
		}
	});
});

let hub: Hub | null = null;
afterEach(async () => { await hub?.stop(); hub = null; });

async function startHub(seed: VolleyballState): Promise<Hub> {
	const root = mkdtempSync(path.join(os.tmpdir(), 'vbkeys-'));
	await saveState(path.join(root, 'data'), seed, Date.now());
	const staticDir = path.join(root, 'static');
	mkdirSync(staticDir);
	hub = createHub({ dataDir: path.join(root, 'data'), packDir: path.join(root, 'pack'), staticDir, port: 0, log: () => undefined });
	await hub.start();
	return hub;
}

const vb = (h: Hub): VolleyballState => {
	const s = h.getState();
	if (s.sport !== 'volleyball') throw new Error('not volleyball');
	return s;
};

describe('pressKey in volleyball', () => {
	it('ten fast home +1 presses add exactly ten points', async () => {
		const h = await startHub(at([newSet('home')]));
		for (let i = 0; i < 10; i++) expect(pressKey(h, 'score', { team: 'home', delta: 1 })).toBe(true);
		expect(vb(h).sets[0].log.filter((t) => t === 'home')).toHaveLength(10);
	});
	it('stops at the set win and refuses the points after it', async () => {
		const h = await startHub(at([setOf(23, 0)]));
		expect(pressKey(h, 'score', { team: 'home', delta: 1 })).toBe(true);
		expect(pressKey(h, 'score', { team: 'home', delta: 1 })).toBe(true);
		const before = h.getState();
		expect(pressKey(h, 'score', { team: 'home', delta: 1 })).toBe(false);
		expect(h.getState()).toBe(before);
	});
	it('a point in a break returns false and leaves the state as it was', async () => {
		const h = await startHub(at([WON]));
		const before = h.getState();
		expect(pressKey(h, 'score', { team: 'home', delta: 1 })).toBe(false);
		expect(pressKey(h, 'call', { team: 'home', call: 'ace' })).toBe(false);
		expect(h.getState()).toBe(before);
	});
	it('Next Period during play returns false and a break moves on', async () => {
		const h = await startHub(demo());
		const before = h.getState();
		expect(pressKey(h, 'period', {})).toBe(false);
		expect(h.getState()).toBe(before);
		const b = await startHub(at([WON]));
		expect(pressKey(b, 'period', {})).toBe(true);
		expect(vb(b).cur).toBe(1);
	});
	it('a call, a timeout, a sub and a serve change the state', async () => {
		const h = await startHub(demo());
		expect(pressKey(h, 'call', { team: 'home', call: 'ace' })).toBe(true);
		expect(vb(h).sets[2].log.filter((t) => t === 'home')).toHaveLength(20);
		expect(pressKey(h, 'timeout', { team: 'home' })).toBe(true);
		expect(vb(h).timeout).toBe('home');
		expect(pressKey(h, 'sub', { team: 'home', step: '1' })).toBe(true);
		expect(vb(h).sets[2].subs.home).toBe(1);
		expect(pressKey(h, 'sub', { team: 'home', step: -1 })).toBe(true);
		expect(pressKey(h, 'sub', { team: 'home', step: -1 })).toBe(false);
	});
	it('score -1 takes a point back', async () => {
		const h = await startHub(demo());
		expect(pressKey(h, 'score', { team: 'home', delta: -1 })).toBe(true);
		expect(vb(h).sets[2].log.filter((t) => t === 'home')).toHaveLength(18);
	});
	it('a serve for the team already serving changes nothing', async () => {
		const h = await startHub(demo());
		expect(pressKey(h, 'serve', { team: 'home' })).toBe(false);
		expect(pressKey(h, 'serve', { team: 'away' })).toBe(true);
	});
	it('a card key uses the pending name', async () => {
		const s = demo({ pending: { home: '8 J. SMITH', away: '' } });
		const h = await startHub(s);
		expect(pressKey(h, 'vbCard', { team: 'home', vbCard: 'yellow' })).toBe(true);
		expect(vb(h).pending.home).toBe('');
	});
});

describe('scoreboard keys', () => {
	it('Sets Won shows the count and steps it', () => {
		expect(keySpecFor('setsWon', { team: 'home', step: '1' }, demo(), 0)).toMatchObject({ top: 'BHS SETS', main: '+1', bottom: '1' });
		expect(actionFor('setsWon', { team: 'away', step: '-1' }, 'volleyball', demo())).toEqual({ type: 'setsWon', team: 'away', step: -1 });
	});
	it('Set Number goes to the next set or back one', () => {
		expect(keySpecFor('setNumber', { step: '-1' }, demo(), 0)).toMatchObject({ top: 'SET NO.', main: '-1', bottom: '3' });
		expect(actionFor('setNumber', { step: '1' }, 'volleyball', demo())).toEqual({ type: 'setSet', index: 3 });
		expect(actionFor('setNumber', { step: '-1' }, 'volleyball', at([setOf(2, 1)]))).toBeNull();
	});
	it('Clock Adjust shows the break and is blank during a set', () => {
		expect(keySpecFor('clockAdjust', { seconds: '60' }, demo(), 0)).toMatchObject({ top: 'SET BREAK', main: '+1m', bottom: 'AFTER SET' });
	});
	it('Horn sounds in every sport without changing the game', () => {
		const sent: unknown[] = [];
		const hub = { dispatch: (a: unknown) => { sent.push(a); }, getState: () => demo() as GameState };
		expect(pressKey(hub, 'horn', {})).toBe(true);
		expect(sent).toEqual([{ type: 'horn' }]);
		expect(actionFor('horn', {}, 'basketball')).toEqual({ type: 'horn' });
	});
});
