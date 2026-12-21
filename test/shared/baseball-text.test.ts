import { describe, it, expect } from 'vitest';
import { BB_DEFAULTS } from '../../src/shared/baseball/constants';
import { freshBaseball } from '../../src/shared/baseball/rules';
import { changeText, finalText, homerHead, innText, pitcherText, TIEBREAKER_TEXT, withWho } from '../../src/shared/baseball/text';
import type { BaseballState, EndedBy } from '../../src/shared/baseball/types';
import { BRANHAM } from '../../src/shared/constants';
import type { TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const NAMES = { home: 'BRANHAM', away: 'WILLOW GLEN' };

function done(home: number, away: number, endedBy: EndedBy | null, inning = 7): BaseballState {
	const s = freshBaseball(BB_DEFAULTS, { home: BRANHAM, away: AWAY }, 'c');
	return { ...s, phase: 'final', inning, endedBy, scores: { home: { ...s.scores.home, line: [home] }, away: { ...s.scores.away, line: [away] } } };
}

describe('strip text', () => {
	it('home run heads', () => {
		expect([homerHead(1), homerHead(2), homerHead(3), homerHead(4)]).toEqual(['SOLO HOME RUN', '2-RUN HOME RUN', '3-RUN HOME RUN', 'GRAND SLAM']);
	});
	it('withWho', () => {
		expect(withWho('DOUBLE', '8 j. smith')).toBe('DOUBLE \u00b7 8 J. SMITH');
		expect(withWho('WALK', '')).toBe('');
	});
	it('pitcher text', () => {
		expect(pitcherText('14 a. lee', 47)).toBe('PITCHING \u00b7 14 A. LEE \u00b7 47 PITCHES');
		expect(changeText('14 a. lee')).toBe('PITCHING CHANGE \u00b7 NOW PITCHING 14 A. LEE');
		expect(TIEBREAKER_TEXT).toBe('TIEBREAKER \u00b7 RUNNER ON 2ND');
	});
});

describe('finalText', () => {
	it('names the winner and score', () => {
		expect(finalText(done(5, 3, 'reg'), NAMES)).toBe('FINAL \u00b7 BRANHAM WINS 5-3');
	});
	it('marks a run rule', () => {
		expect(finalText(done(2, 12, 'run', 5), NAMES)).toBe('FINAL \u00b7 WILLOW GLEN WINS 12-2 \u00b7 RUN RULE');
	});
	it('a tie', () => {
		expect(finalText(done(3, 3, 'called'), NAMES)).toBe('FINAL \u00b7 TIE');
	});
});

describe('innText', () => {
	const at = (inning: number, half: 'top' | 'bottom', phase: 'play' | 'break'): BaseballState => ({ ...done(0, 0, null), inning, half, phase });
	it('play and break', () => {
		expect(innText(at(4, 'top', 'play'))).toBe('TOP 4');
		expect(innText(at(4, 'bottom', 'play'))).toBe('BOT 4');
		expect(innText(at(4, 'top', 'break'))).toBe('MID 4');
		expect(innText(at(4, 'bottom', 'break'))).toBe('END 4');
	});
	it('final shows FINAL or F/n', () => {
		expect(innText(done(1, 0, 'reg', 7))).toBe('FINAL');
		expect(innText(done(1, 0, 'walkoff', 9))).toBe('F/9');
		expect(innText(done(1, 0, 'run', 5))).toBe('F/5');
	});
});
