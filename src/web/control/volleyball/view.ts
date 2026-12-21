import { shownCountdown } from '../../../shared/countdown';
import type { Team } from '../../../shared/types';
import { DOT } from '../../../shared/volleyball/constants';
import { isDeciding, phaseOf, pointForTeam, server, setsWon, target } from '../../../shared/volleyball/rules';
import type { VbPhase, VolleyballState } from '../../../shared/volleyball/types';

const PHASE_TEXT: Record<VbPhase, string> = { play: 'in play', break: 'between sets', final: 'match over' };
const POINT_TEXT = { set: 'set point', match: 'match point' };

const PLAIN_HINT = 'Serve follows the rally winner. Pick the server by hand only to fix a mistake.';
const TOSS_HINT = 'Deciding set: set the first server from the coin toss before the first rally.';
const TOSS_NEXT_HINT = 'Next is the deciding set. After the coin toss, set the first server before the first rally.';

// 'of 5, to 25 \u00b7 in play'
export const setLine = (s: VolleyballState): string =>
	`of ${s.rules.bestOf}, to ${target(s.rules, s.cur)}${DOT}${PHASE_TEXT[phaseOf(s)]}`;

// '2 sets, set point'
export function teamLine(s: VolleyballState, team: Team): string {
	const n = setsWon(s, team);
	const point = pointForTeam(s, team);
	return `${n} set${n === 1 ? '' : 's'}${point ? `, ${POINT_TEXT[point]}` : ''}`;
}

export const timeoutLine = (s: VolleyballState, team: Team): string =>
	`${Math.max(0, s.rules.toPerSet - s.sets[s.cur].to[team])} of ${s.rules.toPerSet} left`;

// the hub ignores a timeout in a break, while another runs, or with none left
export const canTimeout = (s: VolleyballState, team: Team): boolean =>
	phaseOf(s) === 'play' && !s.timeout && s.sets[s.cur].to[team] < s.rules.toPerSet;

export const subLine = (s: VolleyballState, team: Team): string =>
	`${s.sets[s.cur].subs[team]} of ${s.rules.subsPerSet} used`;

// the coin toss comes before the deciding set starts and before its first rally
export function needsToss(s: VolleyballState): boolean {
	if (phaseOf(s) === 'break') return isDeciding(s.rules, s.cur + 1);
	return phaseOf(s) === 'play' && isDeciding(s.rules, s.cur) && s.sets[s.cur].log.length === 0;
}

export function serveHint(s: VolleyballState): string {
	if (!needsToss(s)) return PLAIN_HINT;
	return phaseOf(s) === 'break' ? TOSS_NEXT_HINT : TOSS_HINT;
}

// the timeout, or the break; a leftover paused clock in play shows nothing
export function timerText(s: VolleyballState, now: number): string {
	if (s.timeout) return `${shownCountdown(s.clock, now)} TO`;
	return phaseOf(s) === 'break' ? shownCountdown(s.clock, now) : '-';
}

// the serving team during play; between sets nobody is serving
export const serving = (s: VolleyballState): Team | null => (phaseOf(s) === 'play' ? server(s.sets[s.cur]) : null);
