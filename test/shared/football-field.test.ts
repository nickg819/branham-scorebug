import { describe, it, expect } from 'vitest';
import { FIELDS, lineToGain, newSeries, spotText, downText, gain, flip, enforce, type Foul } from '../../src/shared/football/field';
import { FB_CIF, FB_RANGES, HERO_EVENT_MS, FIRST_DOWN_MS } from '../../src/shared/football/constants';
import type { Ball } from '../../src/shared/football/types';

const F = FIELDS.football;
const FL = FIELDS.flag;
const SHORTS = { home: 'BRH', away: 'WG' } as const;
const ball = (o: Partial<Ball>): Ball => ({ off: 'home', p: 65, ltg: 69, down: 2, phase: 'downs', ...o });
const foul = (name: string, yards: number, team: 'home' | 'away', effect: Foul['effect'] = 'none'): Foul => ({ name, yards, team, effect });

describe('field data', () => {
	it('flag is an 80-yard field from the 14 with no kicking', () => {
		expect(FL.len).toBe(80);
		expect(FL.start).toBe(14);
		expect(FL.tries[2].yd).toBe(10);
		expect(FL.kicking).toBe(false);
		expect(FL.safetyKick).toBe('SAFETY KICK');
	});
	it('football labels its tries and kicks', () => {
		expect(F.tries[1].label).toBe('PAT');
		expect(F.tries[2].label).toBe('2-PT TRY');
		expect(F.kicking).toBe(true);
		expect(F.safetyKick).toBe('FREE KICK');
	});
	it('lists the fouls', () => {
		expect(F.fouls).toHaveLength(16);
		expect(FL.fouls).toHaveLength(9);
		expect(FL.fouls.find(([n]) => n === 'INTENTIONAL GROUNDING')).toEqual(['INTENTIONAL GROUNDING', 0, 'lod']);
	});
	it('has CIF defaults and ranges', () => {
		expect(FB_CIF.football.mercyPts).toBe(35);
		expect(FB_CIF.flag).toMatchObject({ htMin: 5, otSpot: 20, twoPtFrom: 3, mercyFrom: 'last2' });
		expect(FB_RANGES.mercyPts).toEqual({ min: 0, max: 99 });
		expect(HERO_EVENT_MS).toBe(4000);
		expect(FIRST_DOWN_MS).toBe(1600);
	});
});

describe('spotText', () => {
	it('names the side of the field', () => {
		expect(spotText(F, ball({ p: 22 }), SHORTS)).toBe('BRH 22');
		expect(spotText(F, ball({ p: 65 }), SHORTS)).toBe('WG 35');
		expect(spotText(F, ball({ p: 50 }), SHORTS)).toBe('50');
		expect(spotText(F, ball({ off: 'away', p: 65 }), SHORTS)).toBe('BRH 35');
	});
	it('flag midfield and own side', () => {
		expect(spotText(FL, ball({ p: 40 }), SHORTS)).toBe('MIDFIELD');
		expect(spotText(FL, ball({ p: 14 }), SHORTS)).toBe('BRH 14');
	});
});

describe('lineToGain and newSeries', () => {
	it('football is ten yards on, capped at the goal', () => {
		expect(lineToGain(F, 65)).toBe(75);
		expect(lineToGain(F, 95)).toBe(100);
	});
	it('flag is the next zone line', () => {
		expect(lineToGain(FL, 14)).toBe(20);
		expect(lineToGain(FL, 20)).toBe(40);
		expect(lineToGain(FL, 65)).toBe(80);
	});
	it('clamps the spot inside the field', () => {
		expect(newSeries(F, 'home', 0)).toEqual({ off: 'home', p: 1, ltg: 11, down: 1, phase: 'downs' });
		expect(newSeries(F, 'away', 120).p).toBe(99);
		expect(newSeries(FL, 'home', 14, 4)).toMatchObject({ ltg: 20, down: 4 });
	});
});

describe('downText', () => {
	it('shows down and distance', () => {
		expect(downText(F, ball({ down: 3 }))).toBe('3RD & 4');
		expect(downText(F, ball({ p: 65.5, down: 3 }))).toBe('3RD & 4');
	});
	it('shows goal to go', () => {
		expect(downText(F, ball({ p: 92, ltg: 100, down: 1 }))).toBe('1ST & GOAL');
		expect(downText(FL, ball({ p: 70, ltg: 80, down: 2 }))).toBe('2ND & GOAL');
	});
});

describe('gain and flip', () => {
	const third = ball({ down: 3 });
	it('a first down starts a new series', () => {
		expect(gain(F, third, 5)).toEqual({ ball: { off: 'home', p: 70, ltg: 80, down: 1, phase: 'downs' }, result: 'first' });
	});
	it('a short gain moves to the next down', () => {
		expect(gain(F, third, 2)).toEqual({ ball: { ...third, p: 67, down: 4 }, result: 'next' });
	});
	it('fourth down short turns the ball over', () => {
		const r = gain(F, ball({ p: 67, down: 4 }), 1);
		expect(r.result).toBe('turnover');
		expect(r.ball).toEqual({ off: 'away', p: 32, ltg: 42, down: 1, phase: 'downs' });
	});
	it('stays inside the field', () => {
		expect(gain(F, ball({ p: 5, ltg: 15 }), -8).ball.p).toBe(1);
		expect(gain(F, ball({ p: 95, ltg: 100 }), 40).ball.p).toBe(99);
	});
	it('flip gives the other team first and 10 where the ball is', () => {
		expect(flip(F, ball({ p: 30, ltg: 40 }))).toEqual({ off: 'away', p: 70, ltg: 80, down: 1, phase: 'downs' });
	});
});

describe('enforce', () => {
	it('pass interference against the defense is a first down', () => {
		const r = enforce(F, ball({}), foul('PASS INTERFERENCE', 15, 'away'));
		expect(r.ball).toMatchObject({ p: 80, ltg: 90, down: 1 });
		expect(r.first).toBe(true);
	});
	it('holding against the offense moves it back and keeps the down', () => {
		const r = enforce(F, ball({}), foul('HOLDING', 10, 'home'));
		expect(r.ball).toMatchObject({ p: 55, down: 2, ltg: 69 });
		expect(r.first).toBe(false);
	});
	it('half the distance to the goal', () => {
		expect(enforce(F, ball({ p: 8, ltg: 18 }), foul('HOLDING', 10, 'home')).ball.p).toBe(4);
	});
	it('an automatic first down foul', () => {
		const r = enforce(F, ball({ p: 50, ltg: 60 }), foul('ROUGHING THE PASSER', 15, 'away', 'af'));
		expect(r.ball).toMatchObject({ p: 65, down: 1 });
		expect(r.first).toBe(true);
	});
	it('a loss of down foul on the offense', () => {
		const r = enforce(F, ball({}), foul('INTENTIONAL GROUNDING', 5, 'home', 'lod'));
		expect(r.ball).toMatchObject({ p: 60, down: 3 });
		expect(r.first).toBe(false);
	});
	it('does not start a series outside the downs', () => {
		const r = enforce(F, ball({ phase: 'try1', p: 97, ltg: 100 }), foul('OFFSIDE', 5, 'away'));
		expect(r.ball.phase).toBe('try1');
		expect(r.first).toBe(false);
	});
});
