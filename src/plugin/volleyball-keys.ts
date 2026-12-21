import type { VolleyballState } from '../shared/volleyball/types';
import type { SportKeys } from './keyspec';

// the key kinds and settings of volleyball; replaced when the sport is built
export type VolleyballKind = never;
export type VolleyballSettings = Record<never, never>;

export const VOLLEYBALL_KEYS: SportKeys<VolleyballState> = {
	label: 'VOLLEYBALL',
	faces: {},
	action: () => null,
	dryRun: true,
};
