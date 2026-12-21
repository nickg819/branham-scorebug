import { describe, expect, it } from 'vitest';
import { BB_DEFAULTS } from '../../src/shared/baseball/constants';
import { freshBaseball } from '../../src/shared/baseball/rules';
import { pitchLine } from '../../src/shared/baseball/text';
import type { BaseballRules, BaseballState } from '../../src/shared/baseball/types';
import { atBatLine, blurDraft, buttonName, endNote, keepDraft, runLine } from '../../src/web/control/baseball/view';
import { BRANHAM } from '../../src/shared/constants';
import type { TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const NAMES = { home: 'BRANHAM', away: 'WILLOW GLEN' };

function game(patch: Partial<BaseballState>, home: number[] = [], away: number[] = [], rules: Partial<BaseballRules> = {}): BaseballState {
	const s = freshBaseball({ ...BB_DEFAULTS, ...rules }, { home: BRANHAM, away: AWAY }, 'c');
	return { ...s, scores: { home: { ...s.scores.home, line: home }, away: { ...s.scores.away, line: away } }, ...patch };
}

describe('endNote', () => {
	it('names the run rule once the half that decides it is over', () => {
		const s = game({ inning: 5, half: 'top', phase: 'break', outs: 3 }, [4, 0, 0, 3, 3], [0, 0, 0, 0, 0]);
		expect(endNote(s, NAMES)).toBe('Run rule: BRANHAM leads by 10+ after 5. Next half calls Final.');
	});
	it('names a walk-off in the bottom half', () => {
		const s = game({ inning: 7, half: 'bottom' }, [0, 0, 0, 0, 0, 0, 4], [0, 0, 0, 0, 0, 0, 3]);
		expect(endNote(s, NAMES)).toBe('Walk-off: BRANHAM leads. Press Final.');
	});
	it('names a finished regulation game', () => {
		const s = game({ inning: 7, half: 'bottom', phase: 'break', outs: 3 }, [0, 0, 0, 0, 0, 0, 4], [0, 0, 0, 0, 0, 0, 3]);
		expect(endNote(s, NAMES)).toBe('Game over: BRANHAM leads. Next half calls Final.');
	});
	it('says the game is over at FINAL', () => {
		expect(endNote(game({ phase: 'final' }), NAMES)).toBe('Game over. Final is on the bug.');
	});
	it('reminds of the tiebreaker runner from its inning', () => {
		const s = game({ inning: 10 }, [], [], { tbInn: 10 });
		expect(endNote(s, NAMES)).toBe('Tiebreaker innings: each half starts with a runner on 2nd.');
		expect(endNote(game({ inning: 9 }, [], [], { tbInn: 10 }), NAMES)).toBe('');
	});
	it('is empty in an ordinary inning', () => {
		expect(endNote(game({ inning: 3 }), NAMES)).toBe('');
	});
});

describe('pitchLine', () => {
	const pitcher = (pitches: number, name = '14 A. LEE') => ({ scores: { ...game({}).scores, home: { ...game({}).scores.home, pitcher: { name, pitches } } } });
	it('is ok, then near within 10 of the limit, then at it', () => {
		expect(pitchLine(game(pitcher(58)), 'home')).toEqual({ text: '14 A. LEE: 58 pitches, limit 110', level: 'ok' });
		expect(pitchLine(game(pitcher(100)), 'home').level).toBe('near');
		expect(pitchLine(game(pitcher(101)), 'home').level).toBe('near');
		expect(pitchLine(game(pitcher(110)), 'home').level).toBe('at');
		expect(pitchLine(game(pitcher(130)), 'home').level).toBe('at');
	});
	it('has no limit text or level with no limit', () => {
		const s = game(pitcher(58), [], [], { pitchLimit: 0 });
		expect(pitchLine(s, 'home')).toEqual({ text: '14 A. LEE: 58 pitches', level: 'ok' });
	});
	it('drops the name when there is none', () => {
		expect(pitchLine(game(pitcher(3, '')), 'home').text).toBe('3 pitches, limit 110');
	});
});

describe('atBatLine', () => {
	it('names the team batting in play and the team coming up in a break', () => {
		expect(atBatLine(game({ half: 'top' }), NAMES)).toBe('WILLOW GLEN at bat');
		expect(atBatLine(game({ half: 'bottom' }), NAMES)).toBe('BRANHAM at bat');
		expect(atBatLine(game({ half: 'top', phase: 'break', outs: 3 }), NAMES)).toBe('BRANHAM at bat');
		expect(atBatLine(game({ half: 'bottom', phase: 'break', outs: 3 }), NAMES)).toBe('WILLOW GLEN at bat');
	});
	it('is empty at FINAL', () => {
		expect(atBatLine(game({ phase: 'final' }), NAMES)).toBe('');
	});
});

describe('runLine', () => {
	it('counts H and E', () => {
		const s = game({});
		const t = { ...s.scores.home, hits: 6, errors: 0 };
		expect(runLine({ ...s, scores: { ...s.scores, home: t } }, 'home')).toBe('6 H, 0 E');
	});
});

describe('buttonName', () => {
	it('begins with the visible text', () => {
		expect(buttonName('Run +1', '', 'BRANHAM')).toBe('Run +1, BRANHAM');
		expect(buttonName('-1', 'run minus 1', 'BRANHAM')).toBe('-1, run minus 1, BRANHAM');
	});
});

describe('pitcher draft', () => {
	it('is dropped when the hub pitcher changes, kept otherwise', () => {
		expect(keepDraft(true, '14 A. LEE', '14 A. LEE')).toBe(true);
		expect(keepDraft(true, '14 A. LEE', '9 B. KIM')).toBe(false);
		expect(keepDraft(false, '14 A. LEE', '14 A. LEE')).toBe(false);
	});
	it('ends on blur when the box is empty or matches the hub name', () => {
		expect(blurDraft('', '14 A. LEE')).toBe(false);
		expect(blurDraft(' 14 a. lee ', '14 A. LEE')).toBe(false);
		expect(blurDraft('9 B. KIM', '14 A. LEE')).toBe(true);
	});
});
