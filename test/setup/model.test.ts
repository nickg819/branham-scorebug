import { describe, expect, it } from 'vitest';
import { parseGamePack } from '../../src/shared/gamepack';
import { SOCCER_NFHS } from '../../src/shared/constants';
import { fmtSoccerClock } from '../../src/shared/soccer/rules';
import { initialModel, previewState, sampleFor, toPack } from '../../src/setup/page/model';
import { SPORTS } from '../../src/setup/page/sports';
import type { BasketballState } from '../../src/shared/types';

// main's output for the untouched page, key order included
const MAIN_PACK = '{"version":1,"sport":"basketball","design":"c","title":"Branham vs Visitors","rules":{"periods":4,"periodMin":8,"otMin":4,"to60":3,"to30":2,"otTimeouts":1,"bonusAt":5,"foulReset":"quarter"},"teams":{"home":{"name":"BRANHAM","short":"BHS","color":"#151d41","dark":"#0b1029","accent":"#ffffff","logo":null},"away":{"name":"VISITORS","short":"VIS","color":"#4a4d5a","dark":"#2a2c33","accent":"#ffffff","logo":null}}}';

describe('toPack', () => {
	it('keeps the basketball pack byte-identical to main', () => {
		const m = initialModel();
		expect(m.game.sport).toBe('basketball');
		expect(JSON.stringify(toPack(m))).toBe(MAIN_PACK);
		expect(toPack(m)).toEqual(JSON.parse(MAIN_PACK));
	});

	it('carries a typed mascot in capitals and leaves a cleared one out', () => {
		const m = initialModel();
		m.teams.away.info.mascot = ' bears ';
		expect(toPack(m).teams.away.mascot).toBe('BEARS');
		m.teams.away.info.mascot = ' ';
		expect('mascot' in toPack(m).teams.away).toBe(false);
	});

	it('makes a version 2 soccer pack that parses and carries the soccer rules', () => {
		const m = initialModel();
		m.game.sport = 'soccer';
		m.game.soccerRules.gameType = 'playoff';
		const pack = toPack(m);
		expect(pack.version).toBe(2);
		expect(pack.sport).toBe('soccer');
		expect(pack.rules).toEqual({ ...SOCCER_NFHS, gameType: 'playoff' });
		expect(parseGamePack(JSON.parse(JSON.stringify(pack))).ok).toBe(true);
	});

	it('keeps an edited basketball rule across a switch to soccer and back', () => {
		const m = initialModel();
		m.game.rules.periodMin = 6;
		m.game.sport = 'soccer';
		m.game.sport = 'basketball';
		expect(toPack(m).rules).toMatchObject({ periodMin: 6 });
	});
});

describe('previewState', () => {
	it('is a soccer state in the 2nd half at 23:41, stopped, 1-0 to home', () => {
		const m = initialModel();
		m.game.sport = 'soccer';
		const s = previewState(m, { home: 1, away: 0, awayReds: 0 });
		if (s.sport !== 'soccer') throw new Error('not soccer');
		expect(s.period).toBe('2H');
		expect(fmtSoccerClock(s.clock.remainingMs)).toBe('23:41');
		expect(s.clock.runningSince).toBeNull();
		expect([s.scores.home.score, s.scores.away.score]).toEqual([1, 0]);
		expect(s.scores.away.reds).toBe(0);
	});

	it('shows the opponent reds from the sample', () => {
		const m = initialModel();
		m.game.sport = 'soccer';
		const s = previewState(m, { home: 1, away: 0, awayReds: 2 });
		expect(s.sport === 'soccer' && s.scores.away.reds).toBe(2);
	});

	it('keeps the basketball preview: 2nd period at 5:24', () => {
		const s = previewState(initialModel(), sampleFor('basketball')) as BasketballState;
		expect(s.sport).toBe('basketball');
		expect(s.sport === 'basketball' && s.period).toBe(2);
		expect([s.scores.home.score, s.scores.away.score]).toEqual([42, 38]);
		expect(s.clock.remainingMs).toBe(5 * 60000 + 24000);
	});
});

describe('SPORTS', () => {
	it('lists basketball then soccer, each with a label and a sample', () => {
		expect(SPORTS.map((s) => [s.id, s.label])).toEqual([['basketball', 'Basketball'], ['soccer', 'Soccer']]);
		expect(sampleFor('soccer')).toEqual({ home: 1, away: 0, awayReds: 0 });
	});
});
