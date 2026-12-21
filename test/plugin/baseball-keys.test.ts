import { mkdirSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createHub, type Hub } from '../../src/hub/server';
import { saveState } from '../../src/hub/store';
import { BB_DEFAULTS } from '../../src/shared/baseball/constants';
import { freshBaseball } from '../../src/shared/baseball/rules';
import type { BaseballState } from '../../src/shared/baseball/types';
import { BRANHAM, NEUTRAL_COLORS, NFHS, SOCCER_NFHS } from '../../src/shared/constants';
import { freshGame } from '../../src/shared/rules';
import { freshSoccerGame } from '../../src/shared/soccer/rules';
import type { Action, TeamInfo } from '../../src/shared/types';
import { actionFor, keySpecFor, pressKey, type KeyKind, type KeySettings } from '../../src/plugin/keys';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', ...NEUTRAL_COLORS, logo: null };
const teams = { home: BRANHAM, away: AWAY };

// bottom 4, 2-1, one out, runners on 1st and 3rd, Branham 3-2, the away pitcher at 101
function sample(patch: Partial<BaseballState> = {}): BaseballState {
	const s = freshBaseball({ ...BB_DEFAULTS }, teams, 'c');
	const away = { ...s.scores.away, line: [0, 2], pitcher: { name: '14 A. LEE', pitches: 101 } };
	return {
		...s, inning: 4, half: 'bottom', balls: 2, strikes: 1, outs: 1, bases: [true, false, true],
		scores: { home: { ...s.scores.home, line: [1, 0, 0, 2] }, away }, ...patch,
	};
}
const face = (kind: KeyKind, set: KeySettings = {}, s = sample()) => keySpecFor(kind, set, s, 0);

describe('baseball key faces', () => {
	it('score shows the team, its runs and the amount', () => {
		expect(face('score', { team: 'home', delta: 1 })).toMatchObject({ top: 'BHS', main: '+1', bottom: '3' });
		expect(face('score', { team: 'away', delta: -1 })).toMatchObject({ top: 'WG', main: '-1', bottom: '2' });
	});
	it('score with another amount reads USE +1/-1', () => {
		expect(face('score', { team: 'home', delta: 2 })).toMatchObject({ main: '?', bottom: 'USE +1/-1' });
	});
	it('pitch shows the pitch and the count', () => {
		expect(face('pitch', { pitch: 'ball' })).toMatchObject({ top: '1 OUT', main: 'BALL', bottom: '2-1' });
		expect(face('pitch', { pitch: 'looking' }).main).toBe('CALLED K');
	});
	it('play shows the team at bat and the play', () => {
		expect(face('play', { play: 'double' })).toMatchObject({ top: 'BHS', main: 'DOUBLE' });
		expect(face('play', { play: 'ibb' }).main).toBe('INT WALK');
		expect(face('play', { play: 'hbp' }).main).toBe('HIT BY P');
		expect(face('play', { play: 'error' }).main).toBe('ON ERROR');
	});
	it('play names the team coming up in a break', () => {
		const s = sample({ half: 'top', phase: 'break', outs: 3 });
		expect(face('play', { play: 'single' }, s).top).toBe('BHS');
		expect(face('play', { play: 'single' }, { ...s, half: 'bottom' }).top).toBe('WG');
	});
	it('base lights when a runner is on', () => {
		expect(face('base', { base: '1' })).toMatchObject({ main: '1ST', highlight: '#ffffff' });
		expect(face('base', { base: '2' }).highlight).toBeUndefined();
		expect(face('base', { base: '3' }).highlight).toBe('#ffffff');
		expect(face('base', { base: 'clear' }).main).toBe('CLEAR');
	});
	it('countFix shows what the fix changes', () => {
		expect(face('countFix', { fix: 'out+1' })).toMatchObject({ top: 'OUTS', main: '+1', bottom: '1' });
		expect(face('countFix', { fix: 'ball-1' })).toMatchObject({ top: 'BALLS', main: '-1', bottom: '2' });
		expect(face('countFix', { fix: 'strike-1' })).toMatchObject({ top: 'STRIKES', main: '-1', bottom: '1' });
	});
	it('period shows the half and NEXT; at FINAL the final', () => {
		expect(face('period')).toMatchObject({ main: 'NEXT', bottom: 'BOT 4' });
		expect(face('period', {}, sample({ phase: 'final', inning: 7 })).main).toBe('FINAL');
	});
	it('final, line score and pitcher', () => {
		expect(face('final').main).toBe('FINAL');
		expect(face('lineScore').main).toBe('HIDDEN');
		expect(face('lineScore', {}, sample({ line: { on: true, until: null } })).main).toBe('SHOWN');
		expect(face('pitcher', { team: 'away' })).toMatchObject({ top: 'WG', main: 'PITCHER', highlight: '#f5c518' });
		expect(face('pitcher', { team: 'home' }).highlight).toBeUndefined();
	});
	it('pitcher turns red at the limit', () => {
		const s = sample();
		const at = { ...s, scores: { ...s.scores, away: { ...s.scores.away, pitcher: { name: '', pitches: 110 } } } };
		expect(face('pitcher', { team: 'away' }, at).highlight).toBe('#e0262f');
	});
	it('team keys wait for a team', () => {
		expect(face('pitcher').main).toBe('?');
	});
});

describe('baseball keys beside the other sports', () => {
	it('final on basketball still names soccer', () => {
		expect(keySpecFor('final', {}, freshGame(NFHS, teams, 'b'), 0).top).toBe('SOCCER');
	});
	it('pitch and play on soccer name baseball', () => {
		const soccer = freshSoccerGame(SOCCER_NFHS, teams, 'b');
		expect(keySpecFor('pitch', {}, soccer, 0).top).toBe('BASEBALL');
		expect(keySpecFor('play', {}, soccer, 0).top).toBe('BASEBALL');
	});
	it('clock is inert in baseball and presses nothing', () => {
		expect(face('clock')).toMatchObject({ bg: '#2a2b30', main: '-' });
		expect(actionFor('clock', {}, 'baseball')).toBeNull();
		const sent: Action[] = [];
		expect(pressKey({ dispatch: (a) => { sent.push(a); }, getState: () => sample() }, 'clock', {})).toBe(false);
		expect(sent).toEqual([]);
	});
});

describe('baseball actionFor', () => {
	const af = (kind: KeyKind, set: KeySettings): Action | null => actionFor(kind, set, 'baseball');
	it('maps the sport keys', () => {
		expect(af('score', { team: 'away', delta: 1 })).toEqual({ type: 'score', team: 'away', delta: 1 });
		expect(af('score', { team: 'away', delta: -1 })).toEqual({ type: 'score', team: 'away', delta: -1 });
		expect(af('pitch', { pitch: 'foul' })).toEqual({ type: 'pitch', kind: 'foul' });
		expect(af('play', { play: 'hr' })).toEqual({ type: 'play', kind: 'hr', player: '' });
		expect(af('base', { base: '3' })).toEqual({ type: 'base', index: 2 });
		expect(af('base', { base: 'clear' })).toEqual({ type: 'clearBases' });
		expect(af('countFix', { fix: 'out+1' })).toEqual({ type: 'countFix', field: 'outs', delta: 1 });
		expect(af('countFix', { fix: 'ball-1' })).toEqual({ type: 'countFix', field: 'balls', delta: -1 });
		expect(af('lineScore', {})).toEqual({ type: 'lineScore', on: null });
		expect(af('pitcher', { team: 'home' })).toEqual({ type: 'showPitcher', team: 'home' });
		expect(af('period', {})).toEqual({ type: 'period', step: 1 });
		expect(af('final', {})).toEqual({ type: 'final' });
	});
	it('refuses a score amount other than +1 or -1 and incomplete keys', () => {
		expect(af('score', { team: 'home', delta: 2 })).toBeNull();
		expect(af('score', { team: 'home' })).toBeNull();
		expect(af('pitch', {})).toBeNull();
		expect(af('play', {})).toBeNull();
		expect(af('base', {})).toBeNull();
		expect(af('countFix', {})).toBeNull();
		expect(af('pitcher', {})).toBeNull();
	});
});

let hub: Hub | null = null;
let port = 0;
afterEach(async () => { await hub?.stop(); hub = null; });

async function startHub(seed: BaseballState): Promise<Hub> {
	const root = mkdtempSync(path.join(os.tmpdir(), 'bbkeys-'));
	await saveState(path.join(root, 'data'), seed, Date.now());
	mkdirSync(path.join(root, 'static'));
	hub = createHub({ dataDir: path.join(root, 'data'), packDir: path.join(root, 'pack'), staticDir: path.join(root, 'static'), port: 0, log: () => undefined });
	port = await hub.start();
	return hub;
}
const stateOf = (h: Hub): BaseballState => {
	const s = h.getState();
	if (s.sport !== 'baseball') throw new Error('not baseball');
	return s;
};
const fresh = (patch: Partial<BaseballState> = {}): BaseballState => sample({ balls: 0, strikes: 0, outs: 0, bases: [false, false, false], ...patch });

describe('pressKey in baseball', () => {
	it('ten fast Ball presses give two walks and a 2-0 count', async () => {
		const h = await startHub(fresh());
		for (let i = 0; i < 10; i++) expect(pressKey(h, 'pitch', { pitch: 'ball' })).toBe(true);
		const s = stateOf(h);
		expect([s.balls, s.strikes, s.bases]).toEqual([2, 0, [true, true, false]]);
	});
	it('a Ball press in a break starts the next half', async () => {
		const h = await startHub(fresh({ half: 'top', phase: 'break', outs: 3 }));
		expect(pressKey(h, 'pitch', { pitch: 'ball' })).toBe(true);
		expect(stateOf(h)).toMatchObject({ half: 'bottom', phase: 'play', balls: 1 });
	});
	it('a press after FINAL returns false and leaves the state alone', async () => {
		const h = await startHub(fresh({ phase: 'final' }));
		const before = h.getState();
		expect(pressKey(h, 'pitch', { pitch: 'ball' })).toBe(false);
		expect(pressKey(h, 'play', { play: 'single' })).toBe(false);
		expect(h.getState()).toBe(before);
	});
	it('a Single key puts the pending name in the strip and clears it', async () => {
		const s = fresh();
		s.pending.home = '8 J. SMITH';
		const h = await startHub(s);
		const ctl = new AbortController();
		const reader = (await fetch(`http://127.0.0.1:${port}/events`, { signal: ctl.signal })).body!.getReader();
		const dec = new TextDecoder();
		let text = '';
		const seen = async (needle: string): Promise<void> => {
			while (!text.includes(needle)) text += dec.decode((await reader.read()).value);
		};
		await seen('"kind":"state"');
		expect(pressKey(h, 'play', { play: 'single' })).toBe(true);
		await seen('SINGLE \u00b7 8 J. SMITH');
		ctl.abort();
		expect(stateOf(h).pending.home).toBe('');
	});
});

describe('scoreboard keys', () => {
	it('Pitcher shows the pitcher, or fixes the pitch count', () => {
		expect(actionFor('pitcher', { team: 'away' }, 'baseball')).toEqual({ type: 'showPitcher', team: 'away' });
		expect(actionFor('pitcher', { team: 'away', pitches: '-1' }, 'baseball')).toEqual({ type: 'pitches', team: 'away', delta: -1 });
		expect(face('pitcher', { team: 'away', pitches: '1' })).toMatchObject({ top: 'WG PITCH', main: '+1', bottom: '101' });
	});
	it('Hits and Errors shows the count and steps it', () => {
		expect(face('teamStat', { team: 'home', stat: 'errors', delta: '1' as unknown as number })).toMatchObject({ top: 'BHS ERRORS', main: '+1', bottom: '0' });
		expect(actionFor('teamStat', { team: 'home', stat: 'hits', delta: -1 }, 'baseball')).toEqual({ type: 'stat', team: 'home', key: 'hits', delta: -1 });
	});
	it('Next Period can go back in every sport', () => {
		expect(face('period', { step: '-1' }).main).toBe('PREV');
		expect(face('period', {}).main).toBe('NEXT');
		for (const sport of ['basketball', 'soccer', 'volleyball', 'baseball', 'football'] as const) {
			expect(actionFor('period', { step: '-1' }, sport)).toEqual({ type: 'period', step: -1 });
		}
	});
});
