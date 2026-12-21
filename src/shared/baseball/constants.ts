import type { BaseballRules, BbMode } from './types';
import type { GameType } from '../types';

export type BbPreset = Pick<BaseballRules, 'rr1Runs' | 'rr1Inn' | 'rr2Runs' | 'rr2Inn' | 'tbInn' | 'pitchLimit'>;

const BASEBALL: BbPreset = { rr1Runs: 10, rr1Inn: 5, rr2Runs: 0, rr2Inn: 3, tbInn: 0, pitchLimit: 110 };
const SOFTBALL: BbPreset = { rr1Runs: 10, rr1Inn: 5, rr2Runs: 15, rr2Inn: 3, tbInn: 0, pitchLimit: 0 };

// CCS presets by sport, then game type
export const BB_PRESETS: Record<BbMode, Record<GameType, BbPreset>> = {
	baseball: { regular: BASEBALL, playoff: BASEBALL },
	softball: { regular: SOFTBALL, playoff: { ...SOFTBALL, tbInn: 10 } },
};

export const BB_DEFAULTS: BaseballRules = {
	mode: 'baseball', gameType: 'regular', innings: 7, autoLine: true, ...BB_PRESETS.baseball.regular,
};

export const BB_RANGES: Record<Exclude<keyof BaseballRules, 'mode' | 'gameType' | 'autoLine'>, [number, number]> = {
	innings: [1, 12], rr1Runs: [0, 30], rr1Inn: [1, 12], rr2Runs: [0, 30], rr2Inn: [1, 12], tbInn: [0, 15], pitchLimit: [0, 200],
};

export const HR_MS = 3000; // home run callout
export const K_MS = 1600; // strikeout stamp
