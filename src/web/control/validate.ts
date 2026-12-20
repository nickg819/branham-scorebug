import { parseClock } from '../../shared/rules';
import type { Rules } from '../../shared/types';

export type Checked = { ok: true; value: number } | { ok: false; error: string };

export type NumKey = keyof Omit<Rules, 'foulReset'>;

// same ranges as parseAction in shared/actions.ts
export const SETTING_RANGES: Record<NumKey, [number, number]> = {
	periods: [1, 8], periodMin: [1, 20], otMin: [1, 10], to60: [0, 9], to30: [0, 9], otTimeouts: [0, 3], bonusAt: [1, 20],
};
export const SCORE_RANGE: [number, number] = [0, 999];
export const CLOCK_MAX_MS = 3_600_000;
export const NOTE_MAX = 40;

export function checkInt(text: string, min: number, max: number): Checked {
	const t = text.trim();
	if (!/^-?\d+$/.test(t)) return { ok: false, error: 'Enter a whole number' };
	const value = Number(t);
	if (value < min || value > max) return { ok: false, error: `Use ${min} to ${max}` };
	return { ok: true, value };
}

export function checkClock(text: string): Checked {
	const ms = parseClock(text);
	if (ms === null) return { ok: false, error: 'Use M:SS, like 5:30' };
	if (ms > CLOCK_MAX_MS) return { ok: false, error: 'Use 60:00 or less' };
	return { ok: true, value: ms };
}
