import type { VolleyballRules } from './types';

export const DOT = ' \u00b7 ';

// NFHS: best of 5 to 25, deciding set to 15, win by 2, 2 timeouts of 60s a set, 3 min between sets, 18 subs a set
export const VB_NFHS: VolleyballRules = {
	bestOf: 5, setPts: 25, decPts: 15, winBy: 2, cap: 0, toPerSet: 2, toSec: 60, breakMin: 3, subsPerSet: 18,
};
