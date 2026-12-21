import type { VolleyballRules } from './types';

export const DOT = ' \u00b7 ';

// NFHS: best of 5 to 25, deciding set to 15, win by 2, 2 timeouts of 60s a set, 3 min between sets, 18 subs a set
export const VB_NFHS: VolleyballRules = {
	bestOf: 5, setPts: 25, decPts: 15, winBy: 2, cap: 0, toPerSet: 2, toSec: 60, breakMin: 3, subsPerSet: 18,
};

// whole-number ranges the hub, the game pack and the setup page share; bestOf and winBy take only their choices
export const VB_RANGES: Record<Exclude<keyof VolleyballRules, 'bestOf' | 'winBy'>, [number, number]> = {
	setPts: [5, 50], decPts: [5, 50], cap: [0, 20], toPerSet: [0, 5], toSec: [15, 120], breakMin: [1, 10], subsPerSet: [0, 30],
};
export const VB_CHOICES: Record<'bestOf' | 'winBy', readonly number[]> = { bestOf: [3, 5], winBy: [1, 2] };

// when the set scores show
export const HIST_MODES: readonly string[] = ['auto', 'on', 'off'];
