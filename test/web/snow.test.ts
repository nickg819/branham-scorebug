import { describe, expect, it } from 'vitest';
import { type Panel, fall, flakeAlpha, makeFlakes, seeded } from '../../src/web/bug/snow';

const plate = (outer: Panel['outer']): Panel => ({ w: 524, h: 67, outer });

describe('falling snow', () => {
	it('falls, and comes back in at the top', () => {
		const p = plate('left');
		const [f] = makeFlakes(p, seeded(1));
		f.y = 10;
		fall([f], p, 0.05, seeded(2));
		expect(f.y).toBeCloseTo(10 + f.speed * 0.05);
		f.y = p.h + f.r;
		fall([f], p, 0.05, seeded(2));
		expect(f.y).toBe(-f.r);
	});
	it('gathers at the logo end of each plate', () => {
		const nearLeft = (outer: Panel['outer']): number => makeFlakes(plate(outer), seeded(3)).filter((f) => f.x < 262).length;
		expect(nearLeft('left')).toBeGreaterThan(nearLeft('right'));
	});
	it('is dimmer behind the name and score than by the logo', () => {
		const p = plate('right');
		const [f] = makeFlakes(p, seeded(1));
		expect(flakeAlpha({ ...f, x: 0 }, p)).toBeLessThan(flakeAlpha({ ...f, x: p.w }, p) / 2);
	});
	it('does not jump after the page was asleep', () => {
		const p = plate('left');
		const [f] = makeFlakes(p, seeded(1));
		f.y = 0;
		fall([f], p, 60, seeded(2));
		expect(f.y).toBeLessThan(5);
	});
});
