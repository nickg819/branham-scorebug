import { shownCountdown } from '../countdown';
import { isDeciding, matchWinner, phaseOf, points, setWinner, setsWon } from './rules';
import type { Design, Team } from '../types';
import type { VolleyballState } from './types';

export interface CenterView {
	per: string;
	time: string;
	team: Team | null; // whose timeout is running
}

export type SetCell = '' | 'cur' | 'won-home' | 'won-away' | 'off';

// the center block; design C says TIMEOUT in its own cell above it
export function centerView(s: VolleyballState, now: number, design: Design): CenterView {
	const n = s.cur + 1;
	const time = shownCountdown(s.clock, now);
	if (s.timeout) return { per: design === 'b' ? 'TIMEOUT' : '', time, team: s.timeout };
	const phase = phaseOf(s);
	if (phase === 'final') return { per: '', time: 'FINAL', team: null };
	if (phase === 'play') return { per: isDeciding(s.rules, s.cur) ? 'DECIDING' : '', time: `SET ${n}`, team: null };
	if (time === '0:00') return { per: 'NEXT', time: `SET ${n + 1}`, team: null };
	return { per: `SET ${n + 1} IN`, time, team: null };
}

// one per possible set; sets no longer needed are off once the match is won
export function setCells(s: VolleyballState): SetCell[] {
	const over = matchWinner(s) !== null;
	return Array.from({ length: s.rules.bestOf }, (_, i): SetCell => {
		const winner = i <= s.cur ? setWinner(s.rules, s.sets[i], i) : null;
		if (winner) return `won-${winner}`;
		if (over) return 'off';
		return i === s.cur ? 'cur' : '';
	});
}

// the finished sets' points, from set 1; null when the history is hidden (auto shows it between sets and after the match)
export function histCells(s: VolleyballState): Array<{ home: number; away: number }> | null {
	if (s.hist === 'off' || (s.hist === 'auto' && phaseOf(s) === 'play')) return null;
	return s.sets.slice(0, setWinner(s.rules, s.sets[s.cur], s.cur) ? s.cur + 1 : s.cur)
		.map((set) => ({ home: points(set, 'home'), away: points(set, 'away') }));
}

// something counted was taken back, or the match went back a set: the message on air may no longer be true
export function isCorrection(prev: VolleyballState | null, next: VolleyballState): boolean {
	if (!prev) return false;
	if (next.cur !== prev.cur) return next.cur < prev.cur;
	const was = prev.sets[prev.cur];
	const is = next.sets[next.cur];
	const lower = (t: Team): boolean => points(is, t) < points(was, t) || is.to[t] < was.to[t] || is.subs[t] < was.subs[t]
		|| setsWon(next, t) < setsWon(prev, t);
	return lower('home') || lower('away');
}
