import { CLOCK_MAX_MS } from '../../shared/limits';
import { parseClock } from '../../shared/rules';

export type Checked = { ok: true; value: number } | { ok: false; error: string };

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
