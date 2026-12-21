import { describe, expect, it } from 'vitest';
import { BB_DEFAULTS, K_MS } from '../../src/shared/baseball/constants';
import { reduceBaseball } from '../../src/shared/baseball/reducer';
import { freshBaseball } from '../../src/shared/baseball/rules';
import type { BaseballState } from '../../src/shared/baseball/types';
import { BRANHAM, NOTE_UP_MS } from '../../src/shared/constants';
import type { Action, TeamInfo } from '../../src/shared/types';
import { HR_TIMING, isCorrection, lineWait } from '../../src/web/bug/baseball/events';
import { lineKey } from '../../src/web/bug/baseball/markup';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const NOW = 50_000;

const at = (patch: Partial<BaseballState> = {}): BaseballState => ({ ...freshBaseball(BB_DEFAULTS, { home: BRANHAM, away: AWAY }, 'c'), ...patch });
const after = (s: BaseballState, ...actions: Action[]): BaseballState => actions.reduce((st, a) => reduceBaseball(st, a, NOW).state, s);
const run = (delta: 1 | -1): Action => ({ type: 'score', team: 'home', delta });

describe('HR_TIMING', () => {
	it('is the prototype\'s', () => {
		expect(HR_TIMING).toEqual({ ms: 3000, wipeMs: 360, letterMs: 55, whoDelay: 560, shineDelay: 820 });
	});
});

describe('lineWait', () => {
	it('waits out the K stamp after a third-out strikeout', () => {
		const { line } = after(at({ outs: 2, strikes: 2 }), { type: 'pitch', kind: 'strike' });
		expect(lineWait(line, NOW)).toBe(K_MS);
		expect(lineWait(line, NOW + 600)).toBe(K_MS - 600);
		expect(lineWait(line, NOW + K_MS + 1)).toBe(0);
	});

	it('does not wait after any other third out, at FINAL or for the operator', () => {
		expect(lineWait(after(at({ outs: 2 }), { type: 'play', kind: 'out', player: '' }).line, NOW)).toBe(0);
		expect(lineWait(after(at(), { type: 'final' }).line, NOW)).toBe(0);
		expect(lineWait({ on: true, until: null }, NOW)).toBe(0);
		expect(lineWait({ on: false, until: null }, NOW)).toBe(0);
	});

	it('never waits longer than the stamp', () => {
		expect(lineWait({ on: true, until: NOW + NOTE_UP_MS + 60_000 }, NOW)).toBe(K_MS);
	});
});

describe('isCorrection', () => {
	const ahead = after(at(), run(1));

	it('sees a run taken back and a move back from FINAL', () => {
		const final = after(ahead, { type: 'final' });
		expect(isCorrection(ahead, after(ahead, run(-1)))).toBe(true);
		expect(isCorrection(final, after(final, { type: 'final' }))).toBe(true);
	});

	it('sees a run added after FINAL', () => {
		const final = after(ahead, { type: 'final' });
		expect(isCorrection(final, after(final, run(1)))).toBe(true);
	});

	it('passes play, FINAL itself and the first state', () => {
		expect(isCorrection(null, ahead)).toBe(false);
		expect(isCorrection(ahead, after(ahead, run(1)))).toBe(false);
		expect(isCorrection(ahead, after(ahead, { type: 'final' }))).toBe(false);
	});
});

describe('lineKey', () => {
	const s = at();

	it('stays the same for a pitch, a runner, a note or a pitcher', () => {
		const same = after(s, { type: 'pitch', kind: 'ball' }, { type: 'base', index: 1 }, { type: 'note', text: 'HI', team: 'none' },
			{ type: 'pitchingChange', team: 'home', name: '9 LEE' });
		expect(lineKey(same)).toBe(lineKey(s));
	});

	it('changes with a run, hit or error, the half, FINAL and a short name', () => {
		const next: BaseballState[] = [
			after(s, run(1)), after(s, { type: 'stat', team: 'away', key: 'hits', delta: 1 }), after(s, { type: 'stat', team: 'home', key: 'errors', delta: 1 }),
			after(s, { type: 'period', step: 1 }), after(s, { type: 'final' }), { ...s, teams: { ...s.teams, away: { ...AWAY, short: 'WGN' } } },
		];
		next.forEach((n) => expect(lineKey(n)).not.toBe(lineKey(s)));
	});
});
