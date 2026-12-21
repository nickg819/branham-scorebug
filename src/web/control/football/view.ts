import { periodMs, isPlayPeriod, mercyNow, otNum, periodOrder, runningClockOn, timeoutsFor } from '../../../shared/football/periods';
import type { FbPeriod, FootballState, RcMode } from '../../../shared/football/types';
import type { Team } from '../../../shared/types';

const WHEN = { q4: 'from the 4th quarter', h2: 'in the 2nd half', last2: 'in the final 2:00' } as const;

const lead = (s: FootballState): number => Math.abs(s.scores.home.score - s.scores.away.score);

// the running clock rule: whether it is on, off, or waiting for the lead
export function rcLine(s: FootballState, now: number): string {
	const { mode } = s.rc;
	if (mode === 'off') return 'Off by operator';
	if (runningClockOn(s) || (mode === 'auto' && mercyNow(s, now))) return 'Running clock in effect';
	if (mode === 'on') return 'On from the next quarter';
	const { mercyPts, mercyFrom } = s.rules;
	if (mercyPts <= 0) return 'No running clock rule set (margin 0)';
	return `Starts at a ${mercyPts}-point lead ${WHEN[mercyFrom]} (lead now ${lead(s)})`;
}

export const RC_MODES: [RcMode, string][] = [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']];

// quarters, halftime, each overtime the game may reach, and the final
export const quarterOptions = (s: FootballState): FbPeriod[] => periodOrder(s);

export const timeoutsLine = (s: FootballState, team: Team): string => `${s.scores[team].to}/${timeoutsFor(s.rules, s.period)}`;

// a quarter or halftime has a clock; overtime and the final do not
export const isTimed = (s: FootballState): boolean => periodMs(s.rules, s.period) > 0;

// the stop at 2:00 exists in flag football, in the 2nd and 4th quarters
export function twoMinuteState(s: FootballState): { show: boolean; enabled: boolean } {
	return { show: s.rules.mode === 'flag', enabled: s.period === 'Q2' || s.period === 'Q4' };
}

export const hasFieldGoal = (s: FootballState): boolean => s.rules.mode === 'football';

// what the hub would refuse: a down outside a quarter or overtime, or while a try is on the field
export function playFacts(s: FootballState): { downs: boolean; open: boolean } {
	const live = isPlayPeriod(s.period) || otNum(s.period) > 0;
	const tryOn = s.ball.phase === 'try1' || s.ball.phase === 'try2';
	return { downs: live && s.ball.phase === 'downs', open: live && !tryOn };
}
