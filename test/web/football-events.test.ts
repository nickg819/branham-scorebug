import { describe, it, expect } from 'vitest';
import { calloutWord, finalStrip } from '../../src/web/bug/football/events';
import { pipsHTML } from '../../src/web/bug/football/markup';
import { freshFootball } from '../../src/shared/football/periods';
import { FB_CIF } from '../../src/shared/football/constants';
import { BRANHAM } from '../../src/shared/constants';
import type { FootballState } from '../../src/shared/football/types';
import type { TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };

function ended(home: number, away: number): FootballState {
	const s = freshFootball(FB_CIF.football, { home: BRANHAM, away: AWAY }, 'c');
	return { ...s, period: 'FT', scores: { home: { score: home, to: 0 }, away: { score: away, to: 0 } } };
}

describe('finalStrip', () => {
	it('names the winner in its colors, and a tie in neutral', () => {
		expect(finalStrip(ended(21, 14))).toEqual({ text: 'FINAL \u00b7 BRANHAM WINS', team: 'home', glyphs: [] });
		expect(finalStrip(ended(7, 14))).toEqual({ text: 'FINAL \u00b7 WILLOW GLEN WINS', team: 'away', glyphs: [] });
		expect(finalStrip(ended(7, 7))).toEqual({ text: 'FINAL \u00b7 TIE', team: null, glyphs: [] });
	});
});

describe('pipsHTML', () => {
	it('draws one bar per timeout, used ones dim', () => {
		expect(pipsHTML(1, 3)).toBe('<i class=""></i><i class="used"></i><i class="used"></i>');
		expect(pipsHTML(0, 0)).toBe('');
	});
});

describe('calloutWord', () => {
	it('says the points and the kind of score', () => {
		expect(calloutWord({ from: 7, to: 10 }, 'FIELD GOAL')).toBe('+3 FIELD GOAL');
		expect(calloutWord({ from: 0, to: 6 }, 'TOUCHDOWN')).toBe('+6 TOUCHDOWN');
	});
});
