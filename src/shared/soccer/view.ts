import { isTimed, made, nextKicker, periodOf, pkSlots, shownSoccerClock } from './rules';
import type { Design, SoccerState, Team } from '../types';

export interface ClockView {
	per: string;
	time: string;
	brk: boolean;
}

// the clock cell: the countdown, a break label in its place, or (C only) the shootout tally away-home
export function clockView(s: SoccerState, design: Design, now: number): ClockView {
	const p = periodOf(s);
	if (p.kind === 'pk' && design === 'c') return { per: p.label, time: `${made(s, 'away')}-${made(s, 'home')}`, brk: false };
	if (!isTimed(p)) return { per: '', time: p.label, brk: true };
	return { per: p.label, time: shownSoccerClock(s.clock, now), brk: false };
}

// a count taken back or a move back from FINAL: the message on air may no longer be true
export function isCorrection(prev: SoccerState | null, next: SoccerState): boolean {
	if (!prev) return false;
	const lower = (t: Team): boolean => (['score', 'yellows', 'reds'] as const).some((k) => next.scores[t][k] < prev.scores[t][k]);
	return lower('home') || lower('away') || (prev.period === 'FT' && next.period !== 'FT');
}

// one class per shootout slot: the kick, 'next' for the next kicker's empty slot, or '' for still to kick
export function pkSlotClasses(s: SoccerState, t: Team): string[] {
	const kicks = s.scores[t].pk;
	const next = nextKicker(s) === t ? kicks.length : -1;
	return Array.from({ length: pkSlots(s) }, (_, i) => kicks[i] ?? (i === next ? 'next' : ''));
}
