import { describe, it, expect } from 'vitest';
import { DOT, goalText, cardText, playingWithText, finalText, shootoutStatus } from '../../src/shared/soccer/text';
import { freshSoccerGame } from '../../src/shared/soccer/rules';
import { BRANHAM, SOCCER_NFHS } from '../../src/shared/constants';
import type { Kick, SoccerRules, SoccerState, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const K = (str: string): Kick[] => [...str].map((c) => (c === 'm' ? 'make' : 'miss'));

function state(home: number, away: number, pkHome = '', pkAway = '', rules: SoccerRules = SOCCER_NFHS): SoccerState {
	const s = freshSoccerGame(rules, { home: BRANHAM, away: AWAY }, 'c');
	return {
		...s, period: pkHome || pkAway ? 'PK' : 'FT', pkFirst: pkHome || pkAway ? 'away' : null,
		scores: { home: { ...s.scores.home, score: home, pk: K(pkHome) }, away: { ...s.scores.away, score: away, pk: K(pkAway) } },
	};
}

describe('strip text', () => {
	it('uses a middle dot separator', () => {
		expect(DOT).toBe(' \u00b7 ');
	});
	it('goal text', () => {
		expect(goalText('WILLOW GLEN', '8 j. smith', 17)).toBe("GOAL \u00b7 8 J. SMITH \u00b7 17'");
		expect(goalText('WILLOW GLEN', '', null)).toBe('GOAL \u00b7 WILLOW GLEN');
		expect(goalText('WILLOW GLEN', '', 5)).toBe("GOAL \u00b7 WILLOW GLEN \u00b7 5'");
	});
	it('card text', () => {
		expect(cardText('yellow', 'WILLOW GLEN', '', true, 17)).toBe("YELLOW CARD \u00b7 WILLOW GLEN COACH \u00b7 17'");
		expect(cardText('second', 'BRANHAM', '5 a. lee', false, 31)).toBe("2ND YELLOW \u00b7 RED CARD \u00b7 5 A. LEE \u00b7 31'");
		expect(cardText('red', 'BRANHAM', '', false, null)).toBe('RED CARD \u00b7 BRANHAM');
		expect(cardText('red', 'BRANHAM', '9 x. y', true, null)).toBe('RED CARD \u00b7 BRANHAM COACH');
	});
	it('playing with text', () => {
		expect(playingWithText('WILLOW GLEN', 10)).toBe('WILLOW GLEN PLAYING WITH 10');
	});
});

describe('final text', () => {
	it('names a winner by score', () => {
		expect(finalText(state(2, 1))).toBe('FINAL \u00b7 BRANHAM WINS');
		expect(finalText(state(0, 1))).toBe('FINAL \u00b7 WILLOW GLEN WINS');
	});
	it('names a shootout winner', () => {
		expect(finalText(state(1, 1, 'mmxmx', 'mmmmx'))).toBe('FINAL \u00b7 WILLOW GLEN WINS 4-3 ON PKs');
	});
	it('calls it a tie otherwise', () => {
		expect(finalText(state(0, 0))).toBe('FINAL \u00b7 TIE');
		expect(finalText(state(1, 1, 'mm', 'm'))).toBe('FINAL \u00b7 TIE');
	});
});

describe('shootout status', () => {
	it('is empty outside the shootout', () => {
		expect(shootoutStatus(state(1, 1))).toBe('');
		expect(shootoutStatus({ ...state(1, 1, 'mmxmx', 'mmmmx'), period: 'FT' })).toBe('');
	});
	it('says who is up while the shootout is undecided', () => {
		expect(shootoutStatus(state(1, 1, 'm', 'm'))).toBe('Willow Glen is up. Kick 2.');
		expect(shootoutStatus(state(1, 1, 'mmm', 'mmmm'))).toBe('Branham is up. Kick 4.');
		expect(shootoutStatus({ ...state(1, 1), period: 'PK' })).toBe('Either team kicks first.');
	});
	it('names the winner and the next step', () => {
		expect(shootoutStatus(state(1, 1, 'mmxmx', 'mmmmx'))).toBe('Willow Glen wins the shootout 4-3. Press Final or Next period.');
	});
});
