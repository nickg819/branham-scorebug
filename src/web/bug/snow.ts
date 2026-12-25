// Falling snow for one team's panel: the flakes and how they move. No page access, so it can be tested.

export interface Flake {
	x: number;
	y: number;
	r: number; // radius in px
	speed: number; // px per second
	sway: number; // px to each side
	phase: number;
	alpha: number;
}

export type Edge = 'left' | 'right'; // the panel's outer end, where the logo is

export interface Panel {
	w: number;
	h: number;
	outer: Edge;
}

const AREA_PER_FLAKE = 430; // px² of panel for each flake
const SWAY_RATE = 1.1; // radians per second
const TEXT_DIM = 0.6; // how much dimmer a flake is at the inner end, where the name and score are
const MAX_STEP_S = 0.1; // a page that was asleep picks up where it left off

// small repeatable random numbers, so the frost looks the same each time it is drawn
export function seeded(seed: number): () => number {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

// distance from the outer end, 0 to 1, with more flakes near the logo and fewer behind the name
const spread = (rand: () => number): number => rand() ** 1.5;
export const fromOuter = (p: Panel, d: number): number => (p.outer === 'left' ? d : 1 - d) * p.w;

const outerDistance = (p: Panel, x: number): number => (p.outer === 'left' ? x : p.w - x) / p.w;

// near flakes are bigger, brighter and faster than far ones
function makeFlake(p: Panel, rand: () => number): Flake {
	const near = rand() ** 1.6;
	return {
		x: fromOuter(p, spread(rand)), y: rand() * p.h, r: 0.8 + near * 1.9, speed: 11 + near * 24,
		sway: 1.5 + rand() * 4, phase: rand() * Math.PI * 2, alpha: 0.4 + near * 0.55,
	};
}

export const makeFlakes = (p: Panel, rand: () => number): Flake[] =>
	Array.from({ length: Math.round((p.w * p.h) / AREA_PER_FLAKE) }, () => makeFlake(p, rand));

// moves every flake down; one that leaves the bottom comes back in above the top, somewhere else
export function fall(flakes: Flake[], p: Panel, seconds: number, rand: () => number): void {
	const dt = Math.min(Math.max(seconds, 0), MAX_STEP_S);
	for (const f of flakes) {
		f.y += f.speed * dt;
		f.phase += SWAY_RATE * dt;
		if (f.y - f.r <= p.h) continue;
		f.y = -f.r;
		f.x = fromOuter(p, spread(rand));
	}
}

export const flakeX = (f: Flake): number => f.x + Math.sin(f.phase) * f.sway;
export const flakeAlpha = (f: Flake, p: Panel): number => f.alpha * (1 - TEXT_DIM * outerDistance(p, f.x));
