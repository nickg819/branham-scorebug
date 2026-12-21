import { mkdirSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createHub, type Hub } from '../../src/hub/server';
import { saveState } from '../../src/hub/store';
import { BRANHAM } from '../../src/shared/constants';
import { FB_CIF } from '../../src/shared/football/constants';
import { freshFootball } from '../../src/shared/football/periods';
import type { Ball, FbPeriod, FootballState } from '../../src/shared/football/types';
import type { TeamInfo } from '../../src/shared/types';
import { freshGame } from '../../src/shared/rules';
import { NFHS } from '../../src/shared/constants';
import { actionFor, keySpecFor, pressKey, type KeyKind, type KeySettings } from '../../src/plugin/keys';

const WG: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#a9152b', dark: '#55000f', accent: '#fec64f', logo: null };
const teams = { home: BRANHAM, away: WG };
const YELLOW = '#f5c518';
const DIM_BG = '#2a2b30';

// the spec's sample: Q2 6:42 stopped, BHS 14, WG 10, home ball 3rd and 4 at WG 35, home two timeouts left
function sample(mode: 'football' | 'flag' = 'football', over: Partial<FootballState> = {}): FootballState {
	const s = freshFootball(FB_CIF[mode], teams, 'b');
	const ball: Ball = { off: 'home', p: 65, ltg: 69, down: 3, phase: 'downs' };
	return {
		...s, period: 'Q2' as FbPeriod, ball, clock: { remainingMs: 402000, runningSince: null },
		scores: { home: { score: 14, to: 2 }, away: { score: 10, to: 3 } }, ...over,
	};
}
const face = (kind: KeyKind, set: KeySettings, s: FootballState = sample()) => keySpecFor(kind, set, s, 0);
const inTry = (s: FootballState, phase: 'try1' | 'try2' = 'try1'): FootballState => ({ ...s, ball: { ...s.ball, phase, p: 97 } });

describe('football key faces', () => {
	it('Football Score shows the team, its score and the kind', () => {
		expect(face('fbScore', { team: 'home', fbScore: 'touchdown' })).toMatchObject({ top: 'BHS', main: 'TD', bottom: '14' });
		expect(face('fbScore', { team: 'away', fbScore: 'safety' })).toMatchObject({ top: 'WG', main: 'SAFETY', bottom: '10' });
		expect(face('fbScore', { team: 'home', fbScore: 'fieldGoal' }).main).toBe('FG');
	});
	it('Football Score field goal reads NO FG in flag football', () => {
		const k = face('fbScore', { team: 'home', fbScore: 'fieldGoal' }, sample('flag'));
		expect(k.main).toBe('NO FG');
		expect(k.bg).toBe(DIM_BG);
	});
	it('Timeout reads the short name and TO with the timeouts left', () => {
		expect(face('timeout', { team: 'home' })).toMatchObject({ top: 'BHS', main: 'TO', bottom: '2' });
		expect(face('timeout', { team: 'away' })).toMatchObject({ top: 'WG', main: 'TO', bottom: '3' });
	});
	it('Score shows +1 and -1 and refuses other amounts', () => {
		expect(face('score', { team: 'home', delta: -1 })).toMatchObject({ top: 'BHS', main: '-1', bottom: '14' });
		expect(face('score', { team: 'home', delta: 2 }).bottom).toBe('USE +1/-1');
	});
	it('Game Clock is red while stopped, green while running, and a label in overtime', () => {
		const stopped = face('clock', {});
		expect(stopped).toMatchObject({ main: '6:42', bg: '#7a1f1f', bottom: 'STOPPED' });
		const running = sample('football', { clock: { remainingMs: 402000, runningSince: 0 } });
		expect(face('clock', {}, running)).toMatchObject({ bg: '#1f7a3a', bottom: 'RUNNING' });
		expect(face('clock', {}, sample('football', { period: 'OT1' })).main).toBe('OT');
		expect(face('clock', {}, sample('football', { period: 'FT' })).main).toBe('FINAL');
	});
	it('Clock Adjust shows the clock and the amount', () => {
		expect(face('clockAdjust', { seconds: -60 })).toMatchObject({ main: '-1m', bottom: '6:42' });
	});
	it('Next Period shows the period and NEXT', () => {
		expect(face('period', {})).toMatchObject({ main: 'NEXT', bottom: '2ND QTR' });
	});
	it('Downs show the down, distance and spot', () => {
		expect(face('downs', { downs: 'next' })).toMatchObject({ top: 'DOWN', main: 'NEXT', bottom: '3RD & 4' });
		expect(face('downs', { downs: 'first' })).toMatchObject({ top: 'DOWN', main: '1ST', bottom: '3RD & 4' });
	});
	it('Downs look inert during a try and at halftime', () => {
		expect(face('downs', { downs: 'next' }, inTry(sample())).bg).toBe(DIM_BG);
		expect(face('downs', { downs: 'first' }, sample('football', { period: 'HT' })).bg).toBe(DIM_BG);
	});
	it('Try is dim outside a try and shows the try and result during one', () => {
		const out = face('try', { tryResult: 'good' });
		expect(out).toMatchObject({ top: 'EXTRA PT', main: 'GOOD', bg: DIM_BG });
		expect(face('try', { tryResult: 'good' }, inTry(sample()))).toMatchObject({ top: 'EXTRA PT', main: 'GOOD' });
		expect(face('try', { tryResult: 'noGood' }, inTry(sample(), 'try2'))).toMatchObject({ top: '2-POINT', main: 'NO GOOD' });
	});
	it('Flag shows FLAG DOWN on the flag yellow', () => {
		expect(face('flag', {}).main).toBe('FLAG');
		const down = face('flag', {}, sample('football', { flag: true }));
		expect(down).toMatchObject({ main: 'FLAG DOWN', bg: YELLOW });
	});
	it('Turnover shows the new offense', () => {
		expect(face('turnover', { turnover: 'interception' })).toMatchObject({ top: 'TURNOVER', main: 'INT', bottom: 'WG BALL' });
		expect(face('turnover', { turnover: 'fumble' }).main).toBe('FUMBLE');
		expect(face('turnover', { turnover: 'possession' }).bottom).toBe('WG BALL');
		expect(face('turnover', { turnover: 'interception' }, inTry(sample())).bg).toBe(DIM_BG);
	});
	it('Series names its choice and is inert where it does nothing', () => {
		expect(face('series', { series: 'kickoff' }, sample('football')).main).toBe('KICKOFF');
		expect(face('series', { series: 'kickoff' }, sample('flag'))).toMatchObject({ main: 'NO KICKOFF', bg: DIM_BG });
		expect(face('series', { series: 'otSeries' }).bg).toBe(DIM_BG);
		expect(face('series', { series: 'otSeries' }, sample('football', { period: 'OT1' })).bg).not.toBe(DIM_BG);
	});
	it('Two-Minute is inert in football and live in flag football in the 2nd quarter', () => {
		expect(face('twoMinute', {})).toMatchObject({ main: '-', bg: DIM_BG });
		expect(face('twoMinute', {}, sample('flag')).main).toBe('2:00 TO');
		expect(face('twoMinute', {}, sample('flag')).bg).not.toBe(DIM_BG);
	});
	it('Down Bar shows SHOWN or HIDDEN', () => {
		expect(face('downBar', {})).toMatchObject({ top: 'DOWN BAR', main: 'SHOWN' });
		expect(face('downBar', {}, sample('football', { downBar: false })).main).toBe('HIDDEN');
	});
	it('a team key waits for a team', () => {
		expect(face('fbScore', {}).main).toBe('?');
	});
});

describe('football keys on other sports', () => {
	const eight: KeyKind[] = ['fbScore', 'try', 'downs', 'flag', 'turnover', 'series', 'twoMinute', 'downBar'];
	it.each(eight)('%s on basketball is inert and says FOOTBALL', (kind) => {
		const k = keySpecFor(kind, { team: 'home' }, freshGame(NFHS, teams, 'b'), 0);
		expect(k).toMatchObject({ bg: DIM_BG, top: 'FOOTBALL', main: '-' });
	});
});

describe('football actionFor', () => {
	it('maps each key to its action', () => {
		expect(actionFor('fbScore', { team: 'away', fbScore: 'safety' }, 'football')).toEqual({ type: 'safety', team: 'away', player: '' });
		expect(actionFor('fbScore', { team: 'home', fbScore: 'touchdown' }, 'football')).toEqual({ type: 'touchdown', team: 'home', player: '' });
		expect(actionFor('fbScore', { team: 'home', fbScore: 'fieldGoal' }, 'football')).toEqual({ type: 'fieldGoal', team: 'home', player: '' });
		expect(actionFor('score', { team: 'home', delta: -1 }, 'football')).toEqual({ type: 'score', team: 'home', delta: -1 });
		expect(actionFor('score', { team: 'home', delta: 1 }, 'football')).toEqual({ type: 'score', team: 'home', delta: 1 });
		expect(actionFor('score', { team: 'home', delta: 2 }, 'football')).toBeNull();
		expect(actionFor('downs', { downs: 'first' }, 'football')).toEqual({ type: 'firstDown' });
		expect(actionFor('downs', { downs: 'next' }, 'football')).toEqual({ type: 'nextDown' });
		expect(actionFor('timeout', { team: 'away' }, 'football')).toEqual({ type: 'teamTimeout', team: 'away' });
		expect(actionFor('try', { tryResult: 'good' }, 'football')).toEqual({ type: 'tryResult', good: true, player: '' });
		expect(actionFor('try', { tryResult: 'noGood' }, 'football')).toEqual({ type: 'tryResult', good: false, player: '' });
		expect(actionFor('flag', {}, 'football')).toEqual({ type: 'flag', on: null });
		expect(actionFor('turnover', { turnover: 'fumble' }, 'football')).toEqual({ type: 'turnover', kind: 'fumble' });
		expect(actionFor('series', { series: 'kickoff' }, 'football')).toEqual({ type: 'kickoff' });
		expect(actionFor('series', { series: 'otSeries' }, 'football')).toEqual({ type: 'otSeries' });
		expect(actionFor('series', { series: 'comeback' }, 'football')).toEqual({ type: 'comeback' });
		expect(actionFor('twoMinute', {}, 'football')).toEqual({ type: 'twoMinute' });
		expect(actionFor('downBar', {}, 'football')).toEqual({ type: 'downBar', on: null });
		expect(actionFor('period', {}, 'football')).toEqual({ type: 'period', step: 1 });
	});
	it('a possession key hands the ball to the team without it', () => {
		const s = sample();
		expect(actionFor('turnover', { turnover: 'possession' }, 'football', s)).toEqual({ type: 'possession', team: 'away' });
		expect(actionFor('turnover', { turnover: 'possession' }, 'football', { ...s, ball: { ...s.ball, off: 'away' } })).toEqual({ type: 'possession', team: 'home' });
		expect(actionFor('turnover', { turnover: 'possession' }, 'football')).toBeNull();
	});
	it('an unset setting presses what the inspector shows first', () => {
		expect(actionFor('fbScore', { team: 'home' }, 'football')).toEqual({ type: 'touchdown', team: 'home', player: '' });
		expect(actionFor('try', {}, 'football')).toEqual({ type: 'tryResult', good: true, player: '' });
		expect(actionFor('downs', {}, 'football')).toEqual({ type: 'nextDown' });
		expect(actionFor('turnover', {}, 'football')).toEqual({ type: 'turnover', kind: 'interception' });
		expect(actionFor('series', {}, 'football')).toEqual({ type: 'kickoff' });
	});
	it('an unset setting draws the same face as the default', () => {
		expect(face('fbScore', { team: 'home' })).toEqual(face('fbScore', { team: 'home', fbScore: 'touchdown' }));
		expect(face('downs', {})).toEqual(face('downs', { downs: 'next' }));
		expect(face('turnover', {})).toEqual(face('turnover', { turnover: 'interception' }));
		expect(face('series', {})).toEqual(face('series', { series: 'kickoff' }));
		expect(face('try', {}, inTry(sample()))).toEqual(face('try', { tryResult: 'good' }, inTry(sample())));
	});
	it('the eight kinds press nothing in another sport', () => {
		expect(actionFor('fbScore', { team: 'home', fbScore: 'touchdown' }, 'soccer')).toBeNull();
		expect(actionFor('downBar', {}, 'basketball')).toBeNull();
	});
});

let hub: Hub | null = null;
afterEach(async () => { await hub?.stop(); hub = null; });

async function startHub(seed: FootballState): Promise<Hub> {
	const root = mkdtempSync(path.join(os.tmpdir(), 'fbkeys-'));
	await saveState(path.join(root, 'data'), seed, Date.now());
	const staticDir = path.join(root, 'static');
	mkdirSync(staticDir);
	hub = createHub({ dataDir: path.join(root, 'data'), packDir: path.join(root, 'pack'), staticDir, port: 0, log: () => undefined });
	await hub.start();
	return hub;
}
const fb = (h: Hub): FootballState => {
	const s = h.getState();
	if (s.sport !== 'football') throw new Error('not football');
	return s;
};

describe('pressKey in football', () => {
	it('Try Good outside a try returns false and leaves the state alone', async () => {
		const h = await startHub(sample());
		const before = h.getState();
		expect(pressKey(h, 'try', { tryResult: 'good' })).toBe(false);
		expect(h.getState()).toBe(before);
	});
	it('a Field Goal key in flag football returns false', async () => {
		const h = await startHub(sample('flag'));
		const before = h.getState();
		expect(pressKey(h, 'fbScore', { team: 'home', fbScore: 'fieldGoal' })).toBe(false);
		expect(h.getState()).toBe(before);
	});
	it('ten fast home touchdown presses add exactly 60', async () => {
		const h = await startHub(sample());
		const from = fb(h).scores.home.score;
		for (let i = 0; i < 10; i++) expect(pressKey(h, 'fbScore', { team: 'home', fbScore: 'touchdown' })).toBe(true);
		expect(fb(h).scores.home.score).toBe(from + 60);
	});
	it('a touchdown key uses the pending name and clears it', async () => {
		const h = await startHub({ ...sample(), pending: { home: '8 J. SMITH', away: '' } });
		expect(pressKey(h, 'fbScore', { team: 'home', fbScore: 'touchdown' })).toBe(true);
		expect(fb(h).pending.home).toBe('');
	});
	it('Try Good during a try scores the point', async () => {
		const h = await startHub(inTry(sample()));
		expect(pressKey(h, 'try', { tryResult: 'good' })).toBe(true);
		expect(fb(h).scores.home.score).toBe(15);
	});
	it('Down Bar flips the setting and two presses restore it', async () => {
		const h = await startHub(sample());
		expect(pressKey(h, 'downBar', {})).toBe(true);
		expect(fb(h).downBar).toBe(false);
		expect(pressKey(h, 'downBar', {})).toBe(true);
		expect(fb(h).downBar).toBe(true);
	});
	it('a turnover during a try, a kickoff in flag and a series outside overtime alert', async () => {
		const h = await startHub(inTry(sample()));
		expect(pressKey(h, 'turnover', { turnover: 'interception' })).toBe(false);
		expect(pressKey(h, 'downs', { downs: 'first' })).toBe(false);
		await h.stop();
		const f = await startHub(sample('flag'));
		expect(pressKey(f, 'series', { series: 'kickoff' })).toBe(false);
		expect(pressKey(f, 'series', { series: 'otSeries' })).toBe(false);
	});
	it('a possession key changes the offense', async () => {
		const h = await startHub(sample());
		expect(pressKey(h, 'turnover', { turnover: 'possession' })).toBe(true);
		expect(fb(h).ball.off).toBe('away');
	});
});

describe('the ball after a kick', () => {
	const kick = (over: Partial<Ball> = {}): FootballState => sample('football', { ball: { off: 'home', p: 97, ltg: 45, down: 1, phase: 'kickoff', ...over } });
	const ballTo = (team: 'home' | 'away'): KeySettings => ({ turnover: 'possession', team });

	it('every key that moves the ball or calls a down starts the receiving team, and says where', () => {
		expect(face('downs', { downs: 'next' }, kick())).toMatchObject({ top: 'AFTER KICK', main: 'START', bottom: 'WG 20' });
		expect(face('downs', { downs: '10' }, kick())).toMatchObject({ top: 'AFTER KICK', main: '+10', bottom: 'WG 30' });
		expect(face('downs', { downs: '-5' }, kick({ off: 'away', phase: 'freekick', p: 20 }))).toMatchObject({ bottom: 'BHS 15' });
		expect(face('downs', { downs: 'togo+1' }, kick())).toMatchObject({ top: 'TO GO', main: '+1', bg: DIM_BG });
	});
	it('has no interception or fumble before the kick is returned', () => {
		expect(face('turnover', { turnover: 'interception' }, kick()).bg).toBe(DIM_BG);
		expect(actionFor('turnover', { turnover: 'fumble' }, 'football', kick())).toBeNull();
	});
	it('says the extra point comes first during a try', () => {
		expect(face('downs', { downs: '5' }, inTry(sample()))).toMatchObject({ main: '+5', bottom: 'EXTRA PT 1ST', bg: DIM_BG });
	});
	it('a ball key names its team, is framed while that team has it, and rests during a try', () => {
		expect(face('turnover', ballTo('away'), kick())).toMatchObject({ top: 'WG', main: 'BALL', bottom: 'AT 20' });
		expect(face('turnover', ballTo('home'))).toMatchObject({ top: 'BHS', bottom: '1ST HERE', highlight: '#ffffff' });
		expect(face('turnover', ballTo('away')).highlight).toBeUndefined();
		expect(face('turnover', ballTo('home'), inTry(sample())).bg).toBe(DIM_BG);
	});
	it('plays a drive from the keys alone: kickoff, return, first down, touchdown, two points, kickoff', async () => {
		const h = await startHub(kick());
		const press = (kind: KeyKind, set: KeySettings) => expect(pressKey(h, kind, set)).toBe(true);
		press('turnover', ballTo('away'));
		expect(fb(h).ball).toMatchObject({ off: 'away', p: 20, ltg: 30, down: 1, phase: 'downs' });
		press('downs', { downs: '5' });
		press('turnover', ballTo('away'));
		expect(fb(h).ball).toMatchObject({ p: 25, ltg: 35, down: 1 });
		press('downs', { downs: '5' });
		press('downs', { downs: 'next' });
		expect(fb(h).ball).toMatchObject({ p: 30, ltg: 35, down: 2 });
		press('downs', { downs: '10' });
		expect(fb(h).ball).toMatchObject({ p: 40, ltg: 50, down: 1 });
		press('fbScore', { team: 'away', fbScore: 'touchdown' });
		expect(pressKey(h, 'turnover', ballTo('home'))).toBe(false);
		press('try', { tryResult: 'two' });
		expect(fb(h).scores.away.score).toBe(18);
		expect(fb(h).ball.phase).toBe('kickoff');
		press('downs', { downs: 'first' });
		expect(fb(h).ball).toMatchObject({ off: 'home', p: 20, down: 1, phase: 'downs' });
	});
	it('a one-point key is off when overtime requires two', () => {
		const ot = inTry(sample('football', { period: 'OT1', rules: { ...FB_CIF.football, twoPtFrom: 1 } }), 'try2');
		expect(face('try', { tryResult: 'one' }, ot)).toMatchObject({ top: 'EXTRA PT', bottom: '+1', bg: DIM_BG });
		expect(face('try', { tryResult: 'two' }, ot)).toMatchObject({ top: '2-POINT', main: 'GOOD', bottom: '+2' });
	});
	it('starts flag football teams at their own 14', () => {
		const s = sample('flag', { ball: { off: 'away', p: 20, ltg: 40, down: 1, phase: 'freekick' } });
		expect(actionFor('turnover', ballTo('home'), 'football', s)).toEqual({ type: 'receive', team: 'home', yard: 14 });
	});
});

describe('Downs key steps', () => {
	const press = (downs: KeySettings['downs'], s = sample()) => actionFor('downs', { downs }, 'football', s);
	it('moves the ball on the same down, across midfield too', () => {
		expect(press('1')).toEqual({ type: 'spot', side: 'away', yard: 34, first: false });
		expect(press('-10', sample('football', { ball: { ...sample().ball, p: 55 } }))).toEqual({ type: 'spot', side: 'home', yard: 45, first: false });
	});
	it('stops the ball a yard short of either goal line', () => {
		expect(press('10', sample('football', { ball: { ...sample().ball, p: 95 } }))).toMatchObject({ side: 'away', yard: 1 });
		expect(press('-10', sample('football', { ball: { ...sample().ball, p: 4 } }))).toMatchObject({ side: 'home', yard: 1 });
	});
	it('steps the down back and changes the yards to go', () => {
		expect(press('down-1')).toEqual({ type: 'down', down: 2 });
		expect(press('togo+1')).toEqual({ type: 'toGo', yards: 5 });
		expect(press('togo-1')).toEqual({ type: 'toGo', yards: 3 });
	});
	it('refuses what cannot move: 1st down, 1 to go, and a try', () => {
		const first = sample('football', { ball: { ...sample().ball, down: 1, ltg: 66 } });
		expect(press('down-1', first)).toBeNull();
		expect(press('togo-1', first)).toBeNull();
		expect(press('5', inTry(sample()))).toBeNull();
		expect(face('downs', { downs: 'down-1' }, first)).toMatchObject({ top: 'DOWN', main: '-1', bg: DIM_BG });
	});
	it('names its step on the key', () => {
		expect(face('downs', { downs: '5' })).toMatchObject({ top: 'BALL', main: '+5', bottom: 'WG 35' });
		expect(face('downs', { downs: 'togo-1' })).toMatchObject({ top: 'TO GO', main: '-1', bottom: '3RD & 4' });
	});
});
