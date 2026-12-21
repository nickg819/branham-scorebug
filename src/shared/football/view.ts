import { shownCountdown } from '../countdown';
import type { Team } from '../types';
import { downText, spotText } from './field';
import { fieldOf, tryNumber } from './helpers';
import { isPlayPeriod, otNum, periodLabel, periodMs, runningClockOn } from './periods';
import type { FootballState } from './types';

export interface FbClockView {
	per: string;
	time: string;
	brk: boolean; // a label stands in for the time
	rc: boolean; // the running clock line shows
}

// the clock cell: the countdown (halftime too), or a label in its place in overtime and at the final
export function clockView(s: FootballState, now: number): FbClockView {
	const label = periodLabel(s.period);
	const rc = runningClockOn(s);
	if (periodMs(s.rules, s.period) > 0) return { per: label, time: shownCountdown(s.clock, now), brk: false, rc };
	return { per: otNum(s.period) ? 'OVERTIME' : '', time: label, brk: true, rc };
}

// a quarter or overtime: there is a ball and a down
export const inPlay = (s: FootballState): boolean => isPlayPeriod(s.period) || otNum(s.period) > 0;

// the down cell: down and distance or the special down, and the spot; null in breaks
export function heroView(s: FootballState, shorts: Record<Team, string>): { main: string; spot: string } | null {
	if (!inPlay(s)) return null;
	const f = fieldOf(s);
	if (s.ball.phase === 'kickoff') return { main: 'KICKOFF', spot: '' };
	const spot = spotText(f, s.ball, shorts);
	if (s.ball.phase === 'freekick') return { main: f.safetyKick, spot };
	const n = tryNumber(s);
	return { main: n ? f.tries[n].label : downText(f, s.ball), spot };
}

// a hidden down cell still opens for an event; it never opens in a break
export const downOpen = (s: FootballState, eventUp: boolean): boolean => inPlay(s) && (s.downBar || eventUp);

// a score or timeout taken back, or a move back from FINAL: the message on air may no longer be true
export function isCorrection(prev: FootballState | null, next: FootballState): boolean {
	if (!prev) return false;
	const { home, away } = prev.scores;
	const lower = next.scores.home.score < home.score || next.scores.away.score < away.score;
	const back = prev.period === next.period && (next.scores.home.to > home.to || next.scores.away.to > away.to);
	return lower || back || (prev.period === 'FT' && next.period !== 'FT');
}
