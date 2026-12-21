import type { FootballRules } from './types';

export const HERO_EVENT_MS = 4000;
export const FIRST_DOWN_MS = 1600;

// CIF defaults: football is NFHS with the 35-point running clock; flag is NFHS 2026-27 with CIF adoptions
export const FB_CIF: { football: FootballRules; flag: FootballRules } = {
	football: { mode: 'football', qtrMin: 12, htMin: 15, toPerHalf: 3, otTimeouts: 1, overtime: true, otSpot: 10, twoPtFrom: 0, mercyPts: 35, mercyFrom: 'q4' },
	flag: { mode: 'flag', qtrMin: 12, htMin: 5, toPerHalf: 3, otTimeouts: 1, overtime: true, otSpot: 20, twoPtFrom: 3, mercyPts: 28, mercyFrom: 'last2' },
};

type Range = { min: number; max: number };
export const FB_RANGES: Record<'qtrMin' | 'htMin' | 'toPerHalf' | 'otTimeouts' | 'otSpot' | 'twoPtFrom' | 'mercyPts', Range> = {
	qtrMin: { min: 1, max: 15 },
	htMin: { min: 1, max: 30 },
	toPerHalf: { min: 0, max: 5 },
	otTimeouts: { min: 0, max: 3 },
	otSpot: { min: 1, max: 25 },
	twoPtFrom: { min: 0, max: 10 },
	mercyPts: { min: 0, max: 99 },
};
