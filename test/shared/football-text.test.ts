import { describe, it, expect } from 'vitest';
import { scoreText, tryText, turnoverText, penaltyText, timeoutText, finalText } from '../../src/shared/football/text';
import { freshFootball } from '../../src/shared/football/periods';
import { FB_CIF } from '../../src/shared/football/constants';
import { BRANHAM } from '../../src/shared/constants';
import type { Foul } from '../../src/shared/football/field';

const AWAY = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const NAMES = { home: 'BRANHAM', away: 'WILLOW GLEN' };
const HOLDING: Foul = { name: 'HOLDING', yards: 10, team: 'away', effect: 'none' };

describe('football strip text', () => {
	it('score and turnover', () => {
		expect(scoreText('TOUCHDOWN', '8 J. SMITH')).toBe('TOUCHDOWN \u00b7 8 J. SMITH');
		expect(turnoverText('INTERCEPTION', 'BRANHAM')).toBe('INTERCEPTION \u00b7 BRANHAM BALL');
	});
	it('tries', () => {
		expect(tryText('PAT', true, 1, '8 J. SMITH')).toBe('PAT GOOD \u00b7 8 J. SMITH');
		expect(tryText('PAT', false, 1, 'WILLOW GLEN')).toBe('PAT NO GOOD \u00b7 WILLOW GLEN');
		expect(tryText('2-POINT TRY', false, 2, 'WILLOW GLEN')).toBe('2-POINT TRY FAILED \u00b7 WILLOW GLEN');
		expect(tryText('2-POINT TRY', true, 2, 'WILLOW GLEN')).toBe('2-POINT TRY GOOD \u00b7 WILLOW GLEN');
	});
	it('penalties', () => {
		expect(penaltyText('enforce', HOLDING, 'WILLOW GLEN')).toBe('PENALTY \u00b7 HOLDING \u00b7 WILLOW GLEN \u00b7 10 YARDS');
		expect(penaltyText('enforce', { ...HOLDING, yards: 0 }, 'WILLOW GLEN')).toBe('PENALTY \u00b7 HOLDING \u00b7 WILLOW GLEN');
		expect(penaltyText('declined', HOLDING, 'WILLOW GLEN')).toBe('PENALTY DECLINED \u00b7 HOLDING \u00b7 WILLOW GLEN');
		expect(penaltyText('offsetting', HOLDING, 'WILLOW GLEN')).toBe('OFFSETTING PENALTIES \u00b7 REPLAY THE DOWN');
		expect(penaltyText('pickedUp', HOLDING, 'WILLOW GLEN')).toBe('FLAG PICKED UP');
	});
	it('timeouts', () => {
		expect(timeoutText('WILLOW GLEN', 1)).toBe('WILLOW GLEN \u00b7 1 TIMEOUT LEFT');
		expect(timeoutText('WILLOW GLEN', 2)).toBe('WILLOW GLEN \u00b7 2 TIMEOUTS LEFT');
		expect(timeoutText('WILLOW GLEN', 0)).toBe('WILLOW GLEN \u00b7 0 TIMEOUTS LEFT');
	});
	it('final', () => {
		const s = freshFootball(FB_CIF.football, { home: BRANHAM, away: AWAY }, 'c');
		const score = (home: number, away: number) => ({ ...s, scores: { home: { ...s.scores.home, score: home }, away: { ...s.scores.away, score: away } } });
		expect(finalText(score(7, 7), NAMES)).toBe('FINAL \u00b7 TIE');
		expect(finalText(score(14, 7), NAMES)).toBe('FINAL \u00b7 BRANHAM WINS');
		expect(finalText(score(7, 14), NAMES)).toBe('FINAL \u00b7 WILLOW GLEN WINS');
	});
});
