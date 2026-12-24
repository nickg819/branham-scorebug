import { describe, it, expect } from 'vitest';
import { boxText, cardsLine, pkLine, pkControls, periodOptions, packLine, refusedRules } from '../../src/web/control/soccer/view';
import { checkSoccerClock } from '../../src/web/control/validate';
import { freshSoccerGame } from '../../src/shared/soccer/rules';
import { BRANHAM, SOCCER_NFHS } from '../../src/shared/constants';
import type { HubMeta, Kick, SoccerRules, SoccerState, Sport, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const PLAYOFF: SoccerRules = { ...SOCCER_NFHS, gameType: 'playoff' };
const K = (str: string): Kick[] => [...str].map((c) => (c === 'm' ? 'make' : 'miss'));

function at(period: string, rules: SoccerRules = PLAYOFF, home = '', away = ''): SoccerState {
	const s = freshSoccerGame(rules, { home: BRANHAM, away: AWAY }, 'c');
	const first = home || away ? 'away' : null;
	return { ...s, period, pkFirst: first, scores: { home: { ...s.scores.home, pk: K(home) }, away: { ...s.scores.away, pk: K(away) } } };
}

function meta(title: string | null, sport: Sport | null): HubMeta {
	return { serverNow: 0, pendingPack: title ? { title } : null, pendingSport: sport, packErrors: [], layouts: {}, build: '' };
}

describe('cardsLine', () => {
	it('counts yellows, players sent off and players left', () => {
		expect(cardsLine({ score: 0, yellows: 1, reds: 1, pk: [] })).toBe('1 yellow, 1 sent off, playing with 10');
		expect(cardsLine({ score: 2, yellows: 0, reds: 0, pk: [] })).toBe('0 yellow, 0 sent off, playing with 11');
	});
});

describe('pkLine', () => {
	it('shows made of taken, or nothing before a kick', () => {
		expect(pkLine({ score: 0, yellows: 0, reds: 0, pk: K('mxmm') })).toBe('3 of 4');
		expect(pkLine({ score: 0, yellows: 0, reds: 0, pk: [] })).toBe('');
	});
});

describe('pkControls', () => {
	it('hides the row in a regular-season game', () => {
		expect(pkControls(at('2H', SOCCER_NFHS), 'home')).toEqual({ show: false, enabled: false, up: false });
	});
	it('shows the row disabled in a playoff game before PKs', () => {
		expect(pkControls(at('2H'), 'home')).toEqual({ show: true, enabled: false, up: false });
	});
	it('enables both teams during PKs and marks only the team that is up', () => {
		const s = at('PK', PLAYOFF, 'm', 'mm');
		expect(pkControls(s, 'home')).toEqual({ show: true, enabled: true, up: true });
		expect(pkControls(s, 'away')).toEqual({ show: true, enabled: true, up: false });
	});
	it('marks no one before the first kick', () => {
		expect(pkControls(at('PK'), 'home')).toEqual({ show: true, enabled: true, up: false });
		expect(pkControls(at('PK'), 'away')).toEqual({ show: true, enabled: true, up: false });
	});
	it('disables both teams once the shootout is decided', () => {
		const s = at('PK', PLAYOFF, 'xxx', 'mmm');
		expect(pkControls(s, 'home')).toEqual({ show: true, enabled: false, up: false });
		expect(pkControls(s, 'away')).toEqual({ show: true, enabled: false, up: false });
	});
});

describe('periodOptions', () => {
	it('lists the periods for the rules, PKs only in playoffs', () => {
		const regular = periodOptions(SOCCER_NFHS);
		expect(regular.map(([id]) => id)).not.toContain('PK');
		expect(regular[0]).toEqual(['1H', '1ST HALF']);
		expect(regular.at(-1)).toEqual(['FT', 'FINAL']);
		expect(periodOptions(PLAYOFF)).toContainEqual(['PK', 'PKs']);
	});
});

describe('packLine', () => {
	it('names the sport switch only when the pack is the other sport', () => {
		expect(packLine(meta('Branham vs Lynbrook', 'basketball'), 'basketball')).toBeNull();
		expect(packLine(meta('Branham vs Willow Glen', 'soccer'), 'basketball')).toBe('This switches the scorebug to soccer.');
		expect(packLine(meta('Branham vs Lynbrook', 'basketball'), 'soccer')).toBe('This switches the scorebug to basketball.');
		expect(packLine(meta(null, null), 'soccer')).toBeNull();
	});
});

describe('refusedRules', () => {
	it('says why a change that drops the current period is refused', () => {
		expect(refusedRules(at('PK'), SOCCER_NFHS)).toBe('Not changed: the game is in PKs, and that change would remove that period.');
		expect(refusedRules(at('OT2'), { ...PLAYOFF, otPeriods: 1 })).toBe('Not changed: the game is in OT 2, and that change would remove that period.');
	});
	it('allows a change that keeps the current period', () => {
		expect(refusedRules(at('2H'), SOCCER_NFHS)).toBeNull();
		expect(refusedRules(at('OT1'), { ...PLAYOFF, otPeriods: 1 })).toBeNull();
	});
});

describe('boxText', () => {
	it('shows the pending name when the box is not focused', () => {
		expect(boxText({ text: 'old', focused: false, was: 'old', pending: '7 KIM' })).toBe('7 KIM');
	});
	it('leaves typing alone', () => {
		expect(boxText({ text: '8 j. sm', focused: true, was: '8 j.', pending: '8 j. s' })).toBe('8 j. sm');
		expect(boxText({ text: 'x', focused: true, was: 'abc', pending: '' })).toBe('x');
	});
	it('clears a focused box once a key has used its name', () => {
		expect(boxText({ text: '8 j. smith', focused: true, was: '8 j. smith', pending: '' })).toBe('');
	});
});

describe('checkSoccerClock', () => {
	it('accepts M:SS or whole minutes', () => {
		expect(checkSoccerClock('23:41')).toEqual({ ok: true, value: 23 * 60000 + 41000 });
		expect(checkSoccerClock(' 23 ')).toEqual({ ok: true, value: 23 * 60000 });
	});
	it('rejects junk and over 60 minutes', () => {
		expect(checkSoccerClock('abc')).toEqual({ ok: false, error: 'Use M:SS or minutes, like 23:41 or 23' });
		expect(checkSoccerClock('5:75').ok).toBe(false);
		expect(checkSoccerClock('61').ok).toBe(false);
	});
});
