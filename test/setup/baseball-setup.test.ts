import { describe, expect, it } from 'vitest';
import { addedRules, initialModel, pickLevel, setAddedRules, toPack } from '../../src/setup/page/model';
import { baseballSetup } from '../../src/setup/page/baseball';
import { levelPitchLimit, ruleFields, setGameType } from '../../src/setup/page/baseball-rules';
import { sportChoices } from '../../src/setup/page/sports';
import { baseball } from '../../src/shared/baseball/module';
import { atBat, endReason, runs } from '../../src/shared/baseball/rules';
import type { BaseballRules, BaseballState } from '../../src/shared/baseball/types';
import { BRANHAM, NEUTRAL_COLORS } from '../../src/shared/constants';
import { parseGamePack } from '../../src/shared/gamepack';
import type { Action, GameEvent, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'VISITORS', short: 'VIS', ...NEUTRAL_COLORS, logo: null };
const TEAMS = { home: BRANHAM, away: AWAY };
const S = baseballSetup;

// the draft's rules for baseball, changed through the setup the way the page does
function draft() {
	const m = initialModel();
	m.game.sport = 'baseball';
	const get = (): BaseballRules => addedRules(m.game, 'baseball') as BaseballRules;
	const put = (r: BaseballRules): void => setAddedRules(m.game, 'baseball', r);
	return { m, get, mode: (v: string) => put(S.setMode(get(), v)), type: (v: 'regular' | 'playoff') => put(setGameType(get(), v)) };
}

describe('baseball on the setup page', () => {
	it('is in the Sport dropdown with Baseball first and Softball second', () => {
		expect(S.ready).toBe(true);
		expect(sportChoices().map((c) => c.id)).toContain('baseball');
		expect(S.modes).toEqual([{ mode: 'baseball', label: 'Baseball' }, { mode: 'softball', label: 'Softball' }]);
		expect(S.label).toBe('Baseball');
		expect(S.modeOf(S.fresh())).toBe('baseball');
	});

	it('Mode loads the preset for the current game type, both ways', () => {
		const d = draft();
		d.mode('softball');
		expect(d.get()).toMatchObject({ mode: 'softball', pitchLimit: 0, rr2Runs: 15, tbInn: 0 });
		d.type('playoff');
		expect(d.get().tbInn).toBe(10);
		d.mode('baseball');
		expect(d.get()).toMatchObject({ mode: 'baseball', gameType: 'playoff', pitchLimit: 110, rr2Runs: 0, tbInn: 0 });
	});

	it('Level sets the pitch limit in baseball only', () => {
		expect(['Varsity', 'JV', 'Frosh-Soph', 'Freshman', ''].map(levelPitchLimit)).toEqual([110, 90, 90, 90, null]);
		const d = draft();
		pickLevel(d.m.game, 'JV');
		expect(d.get().pitchLimit).toBe(90);
		pickLevel(d.m.game, 'Varsity');
		expect(d.get().pitchLimit).toBe(110);
		d.mode('softball');
		pickLevel(d.m.game, 'JV');
		expect(d.get().pitchLimit).toBe(0);
	});

	it('the level survives a change of mode and of game type', () => {
		const d = draft();
		pickLevel(d.m.game, 'JV');
		d.mode('softball');
		d.mode('baseball');
		expect(d.get().pitchLimit).toBe(90);
		d.type('playoff');
		expect(d.get().pitchLimit).toBe(90);
		d.mode('softball');
		d.type('regular');
		d.mode('baseball');
		expect(d.get()).toMatchObject({ gameType: 'regular', pitchLimit: 90 });
	});

	it('a fresh draft forgets the level', () => {
		const d = draft();
		pickLevel(d.m.game, 'JV');
		const again = initialModel();
		again.game.sport = 'baseball';
		expect(S.setMode(addedRules(again.game, 'baseball') as BaseballRules, 'baseball').pitchLimit).toBe(110);
	});

	it('makes a version 2 pack with the mode that the hub accepts', () => {
		const d = draft();
		d.mode('softball');
		const pack = toPack(d.m);
		expect([pack.version, pack.sport]).toEqual([2, 'baseball']);
		expect((pack.rules as BaseballRules).mode).toBe('softball');
		expect(parseGamePack(JSON.parse(JSON.stringify(pack))).ok).toBe(true);
	});

	it('the pitch limit field is for baseball only', () => {
		expect(ruleFields('baseball').map((f) => f.key)).toContain('pitchLimit');
		expect(ruleFields('softball').map((f) => f.key)).not.toContain('pitchLimit');
		const text = ruleFields('baseball').filter((f) => ['rr1Runs', 'rr2Runs', 'tbInn', 'pitchLimit'].includes(f.key)).map((f) => f.label);
		text.forEach((t) => expect(t).toMatch(/0 is off/));
	});
});

const sampleOf = (over: Partial<BaseballRules> = {}): BaseballState =>
	S.sample({ ...S.fresh(), ...over }, TEAMS, 'c') as BaseballState;

describe('the sample', () => {
	it('is the bottom of the 4th, Branham 3-2, one out, runners on first and third, 2-1', () => {
		const s = sampleOf({ mode: 'softball' });
		expect([s.inning, s.half, s.phase, s.outs, s.balls, s.strikes, s.bases]).toEqual([4, 'bottom', 'play', 1, 2, 1, [true, false, true]]);
		expect([runs(s, 'home'), runs(s, 'away')]).toEqual([3, 2]);
		expect([s.scores.home.hits, s.scores.away.hits, s.scores.away.errors, s.scores.away.pitcher]).toEqual([6, 4, 1, { name: '14 A. LEE', pitches: 58 }]);
		expect(s.scores.home.pitcher).toEqual({ name: '22 J. SMITH', pitches: 61 });
		expect(s.rules.mode).toBe('softball');
		expect(atBat(s)).toBe('home');
	});
});

// each button plays the real reducer; events collected
function press(s: BaseballState, label: string): { s: BaseballState; events: GameEvent[] } {
	const step = S.buttons.find(([text]) => text === label)?.[1];
	if (typeof step !== 'function') throw new Error(`no function button ${label}`);
	let state = s;
	const events: GameEvent[] = [];
	for (const a of step(state) as Action[]) {
		const r = baseball.reduce(state, a, 1000);
		state = r.state;
		events.push(...r.events);
	}
	return { s: state, events };
}

describe('the preview buttons', () => {
	it('lists the eight buttons', () => {
		expect(S.buttons.map(([t]) => t)).toEqual(['Play entrance', 'Strike', 'Single', 'Home run Branham', 'Third out', 'Show line score', 'Show note', 'Reset']);
		expect(S.keys.map(([, , t]) => t)).toEqual(['Ball', 'Strike', 'Branham run']);
	});

	it('Third out ends a half from the sample and again after every other button', () => {
		for (const [before] of S.buttons) {
			let s = sampleOf();
			if (before === 'Third out') s = press(s, 'Third out').s;
			else if (!['Play entrance', 'Show note', 'Reset'].includes(before)) s = press(s, before).s;
			for (let i = 0; i < 2; i++) {
				const r = press(s, 'Third out');
				expect(r.events.some((e) => e.type === 'halfOver'), `${before} then Third out, press ${i}`).toBe(true);
				expect(r.s.phase === 'break' || r.s.phase === 'final').toBe(true);
				s = r.s;
			}
		}
	});

	it('Home run Branham scores for the home team after any other button', () => {
		for (const before of ['Strike', 'Single', 'Third out', 'Home run Branham', 'Show line score']) {
			const s = press(sampleOf(), before).s;
			const r = press(s, 'Home run Branham');
			const homer = r.events.find((e) => e.type === 'homer');
			expect(homer, before).toMatchObject({ type: 'homer', team: 'home' });
			expect(runs(r.s, 'home')).toBeGreaterThan(runs(s, 'home'));
		}
	});

	it('Single moves the runners and Strike adds a strike', () => {
		const s = press(sampleOf(), 'Single').s;
		expect(s.bases).toEqual([true, true, true]);
		expect(press(sampleOf(), 'Strike').s.strikes).toBe(2);
	});

	it('Show line score turns the line score on', () => {
		expect(press(sampleOf(), 'Show line score').s.line.on).toBe(true);
	});

	it('at FINAL, and in a break that ends the game, each button does what its label says', () => {
		let over = sampleOf();
		over = { ...over, inning: 7, half: 'bottom', phase: 'final', outs: 3 };
		const strike = press(over, 'Strike');
		expect(strike.s).toMatchObject({ phase: 'play', strikes: 1 });
		expect(press(over, 'Single').s.bases).toEqual([true, false, false]);
		const hr = press(over, 'Home run Branham');
		expect(hr.events.find((e) => e.type === 'homer')).toMatchObject({ team: 'home' });
		expect(runs(hr.s, 'home')).toBe(1);
		const out = press(over, 'Third out');
		expect(out.events.some((e) => e.type === 'halfOver')).toBe(true);
		expect(out.s.outs).toBe(3);
		expect(press(over, 'Show line score').s.line.on).toBe(true);
		const decided = sampleOf({ innings: 4 });
		const end = press({ ...decided, phase: 'break', outs: 3 }, 'Third out');
		expect(end.events.some((e) => e.type === 'halfOver')).toBe(true);
	});

	it('Third out pressed over and over only ever ends a half', () => {
		let s = sampleOf();
		for (let i = 0; i < 20; i++) {
			const r = press(s, 'Third out');
			expect(r.events.some((e) => e.type === 'halfOver'), `press ${i}`).toBe(true);
			s = r.s;
		}
	});
});
