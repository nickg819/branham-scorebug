import { CLOCK_MAX_MS } from '../../shared/limits';
import { parseClock } from '../../shared/rules';
import { parseCountdown } from '../../shared/countdown';

export type Checked = { ok: true; value: number } | { ok: false; error: string };

export function checkInt(text: string, min: number, max: number): Checked {
	const t = text.trim();
	if (!/^-?\d+$/.test(t)) return { ok: false, error: 'Enter a whole number' };
	const value = Number(t);
	if (value < min || value > max) return { ok: false, error: `Use ${min} to ${max}` };
	return { ok: true, value };
}

function clockChecked(ms: number | null, error: string): Checked {
	if (ms === null) return { ok: false, error };
	if (ms > CLOCK_MAX_MS) return { ok: false, error: 'Use 60:00 or less' };
	return { ok: true, value: ms };
}

export const checkClock = (text: string): Checked => clockChecked(parseClock(text), 'Use M:SS, like 5:30');

export const checkCountdown = (text: string): Checked =>
	clockChecked(parseCountdown(text), 'Use M:SS or minutes, like 23:41 or 23');

export const checkSoccerClock = checkCountdown;
