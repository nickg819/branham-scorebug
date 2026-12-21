import type { BaseballState } from '../shared/baseball/types';
import type { SportKeys } from './keyspec';

// the key kinds and settings of baseball; replaced when the sport is built
export type BaseballKind = never;
export type BaseballSettings = Record<never, never>;

export const BASEBALL_KEYS: SportKeys<BaseballState> = {
	label: 'BASEBALL',
	faces: {},
	action: () => null,
	dryRun: true,
};
