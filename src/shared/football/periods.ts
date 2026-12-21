import { freshCore } from '../core';
import { clockRemaining, other } from '../rules';
import type { Design, Team, TeamInfo } from '../types';
import { FIELDS, newSeries, otSeries } from './field';
import type { FbPeriod, FootballRules, FootballState } from './types';

export const MAX_OT = 20;
export const REGULATION: FbPeriod[] = ['Q1', 'Q2', 'HT', 'Q3', 'Q4'];
const PLAY: FbPeriod[] = ['Q1', 'Q2', 'Q3', 'Q4'];
const QTR_LABEL = { Q1: '1ST QTR', Q2: '2ND QTR', Q3: '3RD QTR', Q4: '4TH QTR' } as const;

export function otNum(p: FbPeriod): number {
	return p.startsWith('OT') ? Number(p.slice(2)) : 0;
}

export const isPlayPeriod = (p: FbPeriod): boolean => PLAY.includes(p);

// a quarter or an overtime: there is a ball and a down
export const inPlay = (s: FootballState): boolean => isPlayPeriod(s.period) || otNum(s.period) > 0;

// regulation, then every overtime reached (at least OT1 when overtime is allowed), then FT
export function periodOrder(s: FootballState): FbPeriod[] {
	const n = Math.max(otNum(s.period), s.rules.overtime ? 1 : 0);
	const ots = Array.from({ length: n }, (_, i): FbPeriod => `OT${i + 1}`);
	return [...REGULATION, ...ots, 'FT'];
}

export function periodLabel(p: FbPeriod): string {
	if (p === 'HT') return 'HALFTIME';
	if (p === 'FT') return 'FINAL';
	const ot = otNum(p);
	if (ot) return ot === 1 ? 'OT' : `${ot}OT`;
	return QTR_LABEL[p as keyof typeof QTR_LABEL];
}

// a quarter or halftime is timed; overtime and the final have no clock
export function periodMs(r: FootballRules, p: FbPeriod): number {
	if (p === 'HT') return r.htMin * 60000;
	return isPlayPeriod(p) ? r.qtrMin * 60000 : 0;
}

const tied = (s: FootballState): boolean => s.scores.home.score === s.scores.away.score;

// a tie after the 4th goes to overtime (if allowed), and overtime goes on until someone leads
export function nextPeriod(s: FootballState): FbPeriod {
	const p = s.period;
	if (p === 'Q4' || otNum(p)) {
		const n = otNum(p) + 1;
		return tied(s) && s.rules.overtime && n <= MAX_OT ? `OT${n}` : 'FT';
	}
	const order = periodOrder(s);
	return order[Math.min(order.indexOf(p) + 1, order.length - 1)];
}

export const timeoutsFor = (r: FootballRules, p: FbPeriod): number => (otNum(p) ? r.otTimeouts : r.toPerHalf);

function ballFor(s: FootballState, p: FbPeriod): FootballState['ball'] {
	const f = FIELDS[s.rules.mode];
	if (otNum(p)) return otSeries(f, s.ball.off, s.rules.otSpot);
	if (p !== 'Q1' && p !== 'Q3') return s.ball;
	return f.start === null ? { ...s.ball, phase: 'kickoff' } : newSeries(f, s.ball.off, f.start);
}

// a half or an overtime resets timeouts and the ball; every period stops the clock at its length
export function enterPeriod(s: FootballState, p: FbPeriod): FootballState {
	const resets = p === 'Q1' || p === 'Q3' || otNum(p) > 0;
	const to = timeoutsFor(s.rules, p);
	const scores = resets
		? { home: { ...s.scores.home, to }, away: { ...s.scores.away, to } }
		: s.scores;
	return { ...s, period: p, scores, ball: ballFor(s, p), flag: false, clock: { remainingMs: periodMs(s.rules, p), runningSince: null } };
}

// going back to a regulation period changes only the period, the clock and the flag
export function returnToPeriod(s: FootballState, p: FbPeriod): FootballState {
	return { ...s, period: p, flag: false, clock: { remainingMs: periodMs(s.rules, p), runningSince: null } };
}

const margin = (s: FootballState): number => Math.abs(s.scores.home.score - s.scores.away.score);

// the running clock rule applies once the lead and the point in the game are both reached
export function mercyNow(s: FootballState, now: number): boolean {
	const { mercyPts, mercyFrom } = s.rules;
	if (mercyPts <= 0 || margin(s) < mercyPts || !isPlayPeriod(s.period)) return false;
	if (mercyFrom === 'h2') return s.period === 'Q3' || s.period === 'Q4';
	if (mercyFrom === 'q4') return s.period === 'Q4';
	return s.period === 'Q4' && clockRemaining(s.clock, now) <= 120000;
}

// once it starts it stays on for the rest of the game, even if the lead shrinks
export function latchRunningClock(s: FootballState, now: number): { state: FootballState; latched: boolean } {
	if (s.rc.mode !== 'auto' || s.rc.latched || !mercyNow(s, now)) return { state: s, latched: false };
	return { state: { ...s, rc: { ...s.rc, latched: true } }, latched: true };
}

export function runningClockOn(s: FootballState): boolean {
	return isPlayPeriod(s.period) && (s.rc.mode === 'on' || (s.rc.mode === 'auto' && s.rc.latched));
}

// the try is a 2-point try from the overtime the rules name on
export function tryPoints(s: FootballState): 1 | 2 {
	const n = otNum(s.period);
	const from = s.rules.twoPtFrom;
	return n > 0 && from > 0 && n >= from ? 2 : 1;
}

// flag football: a team trailing after its score and try may keep the ball, while the other team's first series has not moved
export function canComeback(s: FootballState): boolean {
	const last = s.lastScorer;
	if (s.rules.mode !== 'flag' || !last || !isPlayPeriod(s.period)) return false;
	const { ball } = s;
	if (ball.phase !== 'downs' || ball.off !== other(last) || ball.down !== 1 || ball.p !== FIELDS.flag.start) return false;
	return s.scores[last].score < s.scores[other(last)].score;
}

export function freshFootball(rules: FootballRules, teams: Record<Team, TeamInfo>, design: Design): FootballState {
	const f = FIELDS[rules.mode];
	const side = { score: 0, to: rules.toPerHalf };
	const core = freshCore('football', teams, design);
	return {
		...core,
		rules,
		clock: { remainingMs: rules.qtrMin * 60000, runningSince: null },
		period: 'Q1',
		scores: { home: { ...side }, away: { ...side } },
		ball: f.start === null ? { off: 'away', p: 35, ltg: 45, down: 1, phase: 'kickoff' } : newSeries(f, 'home', f.start),
		flag: false,
		rc: { mode: 'auto', latched: false },
		lastScorer: null,
		downBar: true,
		pending: { home: '', away: '' },
	};
}
