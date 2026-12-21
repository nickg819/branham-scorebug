import { describe, expect, it } from 'vitest';
import { addedRules, initialModel, setAddedRules, toPack } from '../../src/setup/page/model';
import { footballSetup } from '../../src/setup/page/football';
import { pressStep, startKept } from '../../src/setup/page/added-session';
import { addedSetup, sportChoices } from '../../src/setup/page/sports';
import { FB_CIF } from '../../src/shared/football/constants';
import { clockView, heroView } from '../../src/shared/football/view';
import { parseGamePack } from '../../src/shared/gamepack';
import { BRANHAM, NEUTRAL_COLORS } from '../../src/shared/constants';
import type { FootballState } from '../../src/shared/football/types';
import type { TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', ...NEUTRAL_COLORS, logo: null };
const TEAMS = { home: BRANHAM, away: AWAY };
const SHORTS = { home: 'BHS', away: 'WG' };
const union = addedSetup('football');
const sample = (mode: 'football' | 'flag' = 'football'): FootballState => footballSetup.sample(FB_CIF[mode], TEAMS, 'c') as FootballState;

describe('footballSetup', () => {
	it('is ready, labeled Football, with the plugin hint', () => {
		expect(footballSetup.ready).toBe(true);
		expect(footballSetup.label).toBe('Football');
		expect(footballSetup.hint).toBe('Football and flag football need Branham Scorebug plugin 1.2 or newer.');
		expect(sportChoices().map((c) => c.label)).toContain('Football');
	});

	it('has Football first, then Flag football', () => {
		expect(footballSetup.modes).toEqual([{ mode: 'football', label: 'Football' }, { mode: 'flag', label: 'Flag football' }]);
		expect(footballSetup.modeOf(footballSetup.fresh())).toBe('football');
	});

	it('fresh and setMode give copies of the CIF defaults, never the shared object', () => {
		const f = footballSetup.fresh();
		expect(f).toEqual(FB_CIF.football);
		expect(f).not.toBe(FB_CIF.football);
		const flag = footballSetup.setMode(f, 'flag');
		expect(flag).toEqual(FB_CIF.flag);
		expect(flag).not.toBe(FB_CIF.flag);
		const back = footballSetup.setMode(flag, 'football');
		expect(back).toEqual(FB_CIF.football);
		expect(back.htMin).toBe(15);
		expect(back).not.toBe(FB_CIF.football);
	});

	it('setMode discards edits to the old mode, and setLevel changes nothing', () => {
		const edited = { ...footballSetup.fresh(), qtrMin: 8 };
		expect(footballSetup.setMode(edited, 'flag').qtrMin).toBe(12);
		expect(footballSetup.setLevel(edited, 'JV')).toEqual(edited);
	});

	it('sample is the spec moment in football', () => {
		const s = sample();
		expect(s.period).toBe('Q2');
		expect(clockView(s, 0).time).toBe('6:42');
		expect(s.clock.runningSince).toBeNull();
		expect([s.scores.home.score, s.scores.away.score]).toEqual([14, 10]);
		expect(s.scores.home.to).toBe(2);
		expect(s.ball).toMatchObject({ off: 'home', down: 3, phase: 'downs' });
		expect(heroView(s, SHORTS)).toEqual({ main: '3RD & 4', spot: 'WG 35' });
	});

	it('sample reads on the 80-yard field in flag football', () => {
		const s = sample('flag');
		expect(s.rules.mode).toBe('flag');
		expect(heroView(s, SHORTS)).toEqual({ main: '3RD & 4', spot: 'WG 24' });
	});

	it('sample fits short quarters and few timeouts', () => {
		const s = footballSetup.sample({ ...FB_CIF.football, qtrMin: 5, toPerHalf: 1 }, TEAMS, 'b') as FootballState;
		expect(s.clock.remainingMs).toBeLessThanOrEqual(5 * 60000);
		expect(s.scores.home.to).toBe(1);
	});

	it('lists the spec buttons and key previews', () => {
		expect(footballSetup.buttons.map(([t]) => t)).toEqual(
			['Play entrance', 'Touchdown opponent', 'Touchdown Branham', 'Flag', 'First down', 'Show note', 'Reset']);
		expect(footballSetup.keys.map(([, , t]) => t)).toEqual(['Opponent touchdown', 'Branham touchdown', 'Next down']);
	});

	it('the buttons run the real reducer', () => {
		const kept = startKept(footballSetup as never, FB_CIF.football, TEAMS, 'c');
		const step = (name: string) => footballSetup.buttons.find(([t]) => t === name)?.[1];
		const td = step('Touchdown opponent');
		if (typeof td !== 'function') throw new Error('not a step');
		const played = pressStep(kept, td as never, 0);
		expect((played.kept.state as FootballState).scores.away.score).toBe(16);
		expect(played.events.some((e) => e.type === 'fbScore')).toBe(true);
		const flag = step('Flag');
		if (typeof flag !== 'function') throw new Error('not a step');
		expect((pressStep(kept, flag as never, 0).kept.state as FootballState).flag).toBe(true);
	});
});

describe('football in the model', () => {
	it('toPack with Flag football is a version 2 pack carrying rules.mode flag', () => {
		const m = initialModel();
		m.game.sport = 'football';
		setAddedRules(m.game, 'football', union.setMode(addedRules(m.game, 'football'), 'flag'));
		const pack = toPack(m);
		expect(pack).toMatchObject({ version: 2, sport: 'football', rules: { mode: 'flag', htMin: 5 } });
		expect(parseGamePack(JSON.parse(JSON.stringify(pack))).ok).toBe(true);
	});

	it('switching the sport away and back keeps the mode and edited rules', () => {
		const m = initialModel();
		m.game.sport = 'football';
		const flag = union.setMode(addedRules(m.game, 'football'), 'flag');
		setAddedRules(m.game, 'football', { ...footballSetup.fresh(), ...flag, qtrMin: 10 });
		m.game.sport = 'soccer';
		m.game.sport = 'football';
		expect(addedRules(m.game, 'football')).toMatchObject({ mode: 'flag', qtrMin: 10 });
	});

	it('the shared defaults are never changed by a mode switch', () => {
		const m = initialModel();
		const rules = addedRules(m.game, 'football');
		setAddedRules(m.game, 'football', { ...footballSetup.fresh(), ...union.setMode(rules, 'flag'), qtrMin: 3 });
		expect(FB_CIF.flag.qtrMin).toBe(12);
		expect(FB_CIF.football.htMin).toBe(15);
	});
});
