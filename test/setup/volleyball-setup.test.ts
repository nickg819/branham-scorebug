import { describe, expect, it } from 'vitest';
import { addedRules, initialModel, pickLevel, setAddedRules, shownTeams, toPack } from '../../src/setup/page/model';
import type { PreviewStep } from '../../src/setup/page/sport-setup';
import { SETUPS, addedSetup, sportChoices } from '../../src/setup/page/sports';
import { levelFormat, volleyballSetup } from '../../src/setup/page/volleyball';
import { BRANHAM, NEUTRAL_COLORS } from '../../src/shared/constants';
import { parseGamePack } from '../../src/shared/gamepack';
import type { Action, TeamInfo } from '../../src/shared/types';
import { VB_CHOICES, VB_NFHS, VB_RANGES } from '../../src/shared/volleyball/constants';
import { reduceVolleyball } from '../../src/shared/volleyball/reducer';
import { phaseOf, points, server, setsWon } from '../../src/shared/volleyball/rules';
import type { VolleyballRules, VolleyballState } from '../../src/shared/volleyball/types';

const AWAY: TeamInfo = { name: 'VISITORS', short: 'VIS', ...NEUTRAL_COLORS, logo: null };
const TEAMS = { home: BRANHAM, away: AWAY };
const sample = (rules: VolleyballRules = VB_NFHS): VolleyballState => volleyballSetup.sample(rules, TEAMS, 'c');
const rulesOf = (m: ReturnType<typeof initialModel>) => addedRules(m.game, 'volleyball') as VolleyballRules;

type StepFn = Extract<PreviewStep<'volleyball'>, (s: VolleyballState) => Action[]>;
const button = (label: string): PreviewStep<'volleyball'> => {
	const found = volleyballSetup.buttons.find(([text]) => text === label);
	if (!found) throw new Error(`no button ${label}`);
	return found[1];
};
const press = (s: VolleyballState, label: string): VolleyballState =>
	(button(label) as StepFn)(s).reduce((state, a) => reduceVolleyball(state, a, 0).state, s);

describe('levelFormat', () => {
	it('maps each level to a format', () => {
		expect(levelFormat('Varsity')).toBe(5);
		expect(['JV', 'Frosh-Soph', 'Freshman'].map(levelFormat)).toEqual([3, 3, 3]);
		expect(levelFormat('')).toBeNull();
		expect(levelFormat('Other')).toBeNull();
	});
});

describe('Level sets the format', () => {
	it('Volleyball then JV gives best of 3 in the pack', () => {
		const m = initialModel();
		m.game.sport = 'volleyball';
		pickLevel(m.game, 'JV');
		expect(rulesOf(m).bestOf).toBe(3);
		const pack = toPack(m);
		expect(pack).toMatchObject({ version: 2, sport: 'volleyball', rules: { bestOf: 3 } });
		expect(parseGamePack(JSON.parse(JSON.stringify(pack))).ok).toBe(true);
	});
	it('JV then Volleyball gives the same game', () => {
		const a = initialModel();
		pickLevel(a.game, 'JV');
		a.game.sport = 'volleyball';
		const b = initialModel();
		b.game.sport = 'volleyball';
		pickLevel(b.game, 'JV');
		expect(a.game).toEqual(b.game);
		expect(rulesOf(a).bestOf).toBe(3);
	});
	it('Varsity gives best of 5, and every lower level gives best of 3', () => {
		for (const [level, bestOf] of [['Varsity', 5], ['Frosh-Soph', 3], ['Freshman', 3]] as const) {
			const m = initialModel();
			pickLevel(m.game, level);
			expect(rulesOf(m).bestOf).toBe(bestOf);
		}
	});
	it('an edited format stays until the level changes again; None leaves it', () => {
		const m = initialModel();
		pickLevel(m.game, 'JV');
		setAddedRules(m.game, 'volleyball', { ...rulesOf(m), bestOf: 5 });
		expect(rulesOf(m).bestOf).toBe(5);
		pickLevel(m.game, '');
		expect(rulesOf(m).bestOf).toBe(5);
		pickLevel(m.game, 'Freshman');
		expect(rulesOf(m).bestOf).toBe(3);
		pickLevel(m.game, '');
		expect(rulesOf(m).bestOf).toBe(3);
	});
	it('setLevel changes only the format', () => {
		expect(volleyballSetup.setLevel({ ...VB_NFHS, setPts: 21 }, 'JV')).toEqual({ ...VB_NFHS, setPts: 21, bestOf: 3 });
	});
});

describe('the page keeps each sport\'s rules', () => {
	it('an edited basketball rule and volleyball rule survive switching sports', () => {
		const m = initialModel();
		m.game.rules.periodMin = 6;
		m.game.sport = 'volleyball';
		setAddedRules(m.game, 'volleyball', { ...rulesOf(m), setPts: 21 });
		m.game.sport = 'basketball';
		expect(toPack(m)).toMatchObject({ rules: { periodMin: 6 } });
		m.game.sport = 'volleyball';
		expect(toPack(m)).toMatchObject({ rules: { setPts: 21 } });
	});
});

describe('the Volleyball entry', () => {
	it('is in the Sport dropdown with its hint and no modes', () => {
		expect(volleyballSetup.ready).toBe(true);
		expect(sportChoices().map((c) => c.label)).toContain('Volleyball');
		expect(SETUPS.volleyball).toBe(volleyballSetup);
		expect(volleyballSetup.label).toBe('Volleyball');
		expect(volleyballSetup.hint).toBe('Volleyball needs Branham Scorebug plugin 1.2 or newer.');
		expect(volleyballSetup.modes).toEqual([]);
		expect(volleyballSetup.modeOf(VB_NFHS)).toBe('');
		expect(volleyballSetup.setMode(VB_NFHS, 'x')).toEqual(VB_NFHS);
		expect(addedSetup('volleyball').fresh()).toEqual(VB_NFHS);
	});
	it('names its seven buttons and three keys', () => {
		expect(volleyballSetup.buttons.map(([t]) => t)).toEqual([
			'Play entrance', 'Point opponent', 'Point Branham', 'Win set Branham', 'Timeout opponent', 'Show note', 'Reset',
		]);
		expect(volleyballSetup.buttons.filter(([, s]) => typeof s === 'string').map(([, s]) => s)).toEqual(['entrance', 'note', 'reset']);
		expect(volleyballSetup.keys.map(([kind, , text]) => [kind, text])).toEqual([
			['score', 'Opponent point'], ['score', 'Branham point'], ['timeout', 'Branham timeout'],
		]);
	});
	it('the pack the page writes passes the pack check', () => {
		const m = initialModel();
		m.game.sport = 'volleyball';
		const pack = toPack(m);
		expect([pack.version, pack.sport]).toEqual([2, 'volleyball']);
		expect(parseGamePack(JSON.parse(JSON.stringify(pack))).ok).toBe(true);
		expect(shownTeams(m).home.short).toBe('BHS');
	});
});

describe('sample', () => {
	it('is set 3 at 19-17, Branham serving, sets 1-1, one Branham timeout used', () => {
		const s = sample();
		expect(s.cur).toBe(2);
		expect(points(s.sets[2], 'home')).toBe(19);
		expect(points(s.sets[2], 'away')).toBe(17);
		expect(server(s.sets[2])).toBe('home');
		expect([setsWon(s, 'home'), setsWon(s, 'away')]).toEqual([1, 1]);
		expect(s.sets[0].log.filter((t) => t === 'away')).toHaveLength(25);
		expect(s.sets[0].log.filter((t) => t === 'home')).toHaveLength(21);
		expect(s.sets[1].log.filter((t) => t === 'home')).toHaveLength(25);
		expect(s.sets[1].log.filter((t) => t === 'away')).toHaveLength(19);
		expect(s.sets[2].to).toEqual({ home: 1, away: 0 });
		expect(phaseOf(s)).toBe('play');
		expect(s.timeout).toBeNull();
	});
	it('best of 3 makes set 3 the deciding set, so the sample stays inside it', () => {
		const s = sample({ ...VB_NFHS, bestOf: 3 });
		expect([points(s.sets[2], 'home'), points(s.sets[2], 'away')]).toEqual([9, 7]);
		expect(phaseOf(s)).toBe('play');
	});
	it('takes the teams and design it is given', () => {
		const s = volleyballSetup.sample(VB_NFHS, TEAMS, 'b');
		expect(s.design).toBe('b');
		expect(s.teams.away.name).toBe('VISITORS');
		expect(s.rules).toEqual(VB_NFHS);
	});
	it('stays in play, with sets 1-1, for every combination of the rule extremes', () => {
		const pick = (k: keyof typeof VB_RANGES): number[] => [...VB_RANGES[k], VB_NFHS[k]];
		for (const bestOf of VB_CHOICES.bestOf) for (const winBy of VB_CHOICES.winBy) {
			for (const setPts of pick('setPts')) for (const decPts of pick('decPts')) for (const cap of pick('cap')) for (const toPerSet of pick('toPerSet')) {
				const rules = { ...VB_NFHS, bestOf, winBy, setPts, decPts, cap, toPerSet } as VolleyballRules;
				const s = sample(rules);
				expect(phaseOf(s)).toBe('play');
				expect([setsWon(s, 'home'), setsWon(s, 'away')]).toEqual([1, 1]);
				expect(server(s.sets[2])).toBe('home');
				expect(s.sets[2].to.home).toBeLessThanOrEqual(toPerSet);
			}
		}
	});
});

describe('preview buttons run the real reducer', () => {
	it('a point goes to the team named', () => {
		const s = press(sample(), 'Point Branham');
		expect(points(s.sets[2], 'home')).toBe(20);
		expect(points(press(sample(), 'Point opponent').sets[2], 'away')).toBe(18);
	});
	it('Timeout opponent uses an opponent timeout', () => {
		const s = press(sample(), 'Timeout opponent');
		expect(s.timeout).toBe('away');
		expect(s.sets[2].to.away).toBe(1);
	});
	it('Win set Branham sends the points the set still needs and no more', () => {
		const steps = (button('Win set Branham') as StepFn)(sample());
		expect(steps).toEqual(Array(6).fill({ type: 'point', team: 'home' }));
		const s = press(sample(), 'Win set Branham');
		expect(phaseOf(s)).toBe('break');
		expect([points(s.sets[2], 'home'), points(s.sets[2], 'away')]).toEqual([25, 17]);
		expect([setsWon(s, 'home'), setsWon(s, 'away')]).toEqual([2, 1]);
	});
	it('Win set Branham needs two more points in a close set', () => {
		const base = sample();
		const close = { ...base, sets: base.sets.map((set, i) => (i === 2 ? { ...set, log: [...Array(24).fill('away'), ...Array(24).fill('home')] } : set)) } as VolleyballState;
		expect((button('Win set Branham') as StepFn)(close)).toHaveLength(2);
	});
	it('between sets it starts the next set first', () => {
		const between = press(sample(), 'Win set Branham');
		expect(phaseOf(between)).toBe('break');
		const steps = (button('Win set Branham') as StepFn)(between);
		expect(steps[0]).toEqual({ type: 'period', step: 1 });
		expect(steps).toHaveLength(26);
		const after = press(between, 'Win set Branham');
		expect(after.cur).toBe(3);
		expect(points(after.sets[3], 'home')).toBe(25);
		expect(phaseOf(after)).toBe('final');
	});
	it('after the match it does nothing harmful', () => {
		const over = press(sample({ ...VB_NFHS, bestOf: 3 }), 'Win set Branham');
		expect(phaseOf(over)).toBe('final');
		expect((button('Win set Branham') as StepFn)(over)).toEqual([]);
		expect(press(over, 'Win set Branham')).toBe(over);
		expect(press(over, 'Point Branham')).toBe(over);
	});
});
