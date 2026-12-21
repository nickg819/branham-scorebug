import type { Rules } from './types';

// one source for the ranges the hub, the game pack, the control panel and the setup page all check
export type RuleNumKey = Exclude<keyof Rules, 'foulReset'>;

export const RULE_RANGES: Record<RuleNumKey, [number, number]> = {
	periods: [1, 8], periodMin: [1, 20], otMin: [1, 10], to60: [0, 9], to30: [0, 9], otTimeouts: [0, 3], bonusAt: [1, 20],
};
export const SCORE_RANGE: [number, number] = [0, 999]; // scores and team fouls
export const CLOCK_MAX_MS = 3_600_000;
export const NOTE_MAX = 40;
export const NAME_MAX = 30;
export const SHORT_MAX = 6;
export const MASCOT_MAX = 14;

export const SOCCER_RANGES: Record<'halfMin' | 'htMin' | 'otMin' | 'otPeriods', [number, number]> = {
	halfMin: [1, 45], htMin: [1, 20], otMin: [1, 15], otPeriods: [0, 4],
};
export const PLAYER_MAX = 22;
