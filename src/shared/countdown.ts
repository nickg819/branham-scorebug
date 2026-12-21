import { clockRemaining } from './rules';
import type { Clock, CoreState } from './types';

// M:SS, rounding a part second up so 0:00 means time is up
export function fmtCountdown(ms: number): string {
	const s = Math.ceil(Math.max(0, ms) / 1000);
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// 'M:SS' or whole minutes -> ms; null if invalid
export function parseCountdown(text: string): number | null {
	const m = String(text).trim().match(/^(\d+)(?::(\d{1,2}))?$/);
	if (!m) return null;
	const sec = m[2] === undefined ? 0 : Number(m[2]);
	return sec > 59 ? null : (Number(m[1]) * 60 + sec) * 1000;
}

export const shownCountdown = (c: Clock, now: number): string => fmtCountdown(clockRemaining(c, now));

// folds elapsed time into remainingMs and stops the clock
export function stopClock<S extends CoreState>(s: S, now: number): S {
	return { ...s, clock: { remainingMs: clockRemaining(s.clock, now), runningSince: null } };
}

// stops a running clock, starts a stopped one; a clock at 0 stays as it is
export function toggleClock<S extends CoreState>(s: S, now: number): S {
	if (s.clock.runningSince !== null) return stopClock(s, now);
	if (s.clock.remainingMs <= 0) return s;
	return { ...s, clock: { remainingMs: s.clock.remainingMs, runningSince: now } };
}

// keeps a running clock running from `now`, clamped to 0 and maxMs
export function withRemaining<S extends CoreState>(s: S, ms: number, now: number, maxMs = Infinity): S {
	const runningSince = s.clock.runningSince === null ? null : now;
	return { ...s, clock: { remainingMs: Math.min(maxMs, Math.max(0, ms)), runningSince } };
}
