import type { FootballState } from '../shared/football/types';
import type { SportKeys } from './keyspec';

// the key kinds and settings of football; replaced when the sport is built
export type FootballKind = never;
export type FootballSettings = Record<never, never>;

export const FOOTBALL_KEYS: SportKeys<FootballState> = {
	label: 'FOOTBALL',
	faces: {},
	action: () => null,
	dryRun: true,
};
