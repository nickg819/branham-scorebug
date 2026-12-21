import { FIELDS } from '../../../shared/football/field';
import { tryNumber } from '../../../shared/football/helpers';
import {
	canComeback, isPlayPeriod, mercyNow, otNum, periodLabel, periodMs, periodOrder, runningClockOn, timeoutsFor, tryPoints,
} from '../../../shared/football/periods';
import type { FbPeriod, FootballMode, FootballState, RcMode } from '../../../shared/football/types';
import { heroView } from '../../../shared/football/view';
import { DOT } from '../../../shared/soccer/text';
import type { Team } from '../../../shared/types';

const WHEN = { q4: 'from the 4th quarter', h2: 'in the 2nd half', last2: 'in the final 2:00' } as const;

const lead = (s: FootballState): number => Math.abs(s.scores.home.score - s.scores.away.score);

// the running clock rule: whether it is on, off, or waiting for the lead
export function rcLine(s: FootballState, now: number): string {
	const { mode } = s.rc;
	if (mode === 'off') return 'Off by operator';
	if (runningClockOn(s) || (mode === 'auto' && (s.rc.latched || mercyNow(s, now)))) return 'Running clock in effect';
	if (mode === 'on') return 'On from the next quarter';
	const { mercyPts, mercyFrom } = s.rules;
	if (mercyPts <= 0) return 'No running clock rule set (margin 0)';
	return `Starts at a ${mercyPts}-point lead ${WHEN[mercyFrom]} (lead now ${lead(s)})`;
}

// the most yards the hub accepts for a gain, the distance to go or a penalty
export const MAX_YARDS = 99;

// a foul's effect follows its final name: an exact match on the mode's list, else none
export function foulEffect(mode: FootballMode, name: string): FoulOption['effect'] {
	const key = name.trim().toUpperCase();
	return FIELDS[mode].fouls.find(([n]) => n === key)?.[2] ?? 'none';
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

// 'BRANHAM BALL . 3RD & 4 AT WG 35'; the period label in breaks
export function situationLine(s: FootballState, names: Record<Team, string>, shorts: Record<Team, string>): string {
	const v = heroView(s, shorts);
	if (!v) return periodLabel(s.period);
	return `${names[s.ball.off]} BALL${DOT}${v.main}${v.spot ? ` AT ${v.spot}` : ''}`;
}

export interface FoulOption {
	name: string;
	yards: number;
	effect: 'none' | 'af' | 'lod';
}

// the mode's fouls, then Other (a blank name the operator types)
export function foulOptions(mode: FootballMode): FoulOption[] {
	const list = FIELDS[mode].fouls.map(([name, yards, effect]): FoulOption => ({ name, yards, effect: effect ?? 'none' }));
	return [...list, { name: '', yards: 5, effect: 'none' }];
}

const EFFECT = { none: '', af: ', 1st down', lod: ', loss of down' } as const;

export function foulLabel(f: FoulOption): string {
	if (f.name === '') return 'Other (type it)';
	return `${f.name} (${f.yards ? `${f.yards} yds` : 'no yards'}${EFFECT[f.effect]})`;
}

// which series buttons do anything: no kickoff in flag or overtime, an overtime series only in overtime
export function seriesButtons(s: FootballState): { kickoff: boolean; otSeries: boolean; comeback: boolean } {
	return { kickoff: FIELDS[s.rules.mode].kicking && isPlayPeriod(s.period), otSeries: otNum(s.period) > 0, comeback: canComeback(s) };
}

// the try buttons: live only while a try is on the field; 1 point is off when overtime requires 2
export function tryFacts(s: FootballState): { on: boolean; one: boolean; two: boolean; which: 1 | 2 | null } {
	const n = tryNumber(s);
	return { on: n > 0, one: n > 0 && tryPoints(s) !== 2, two: n > 0, which: n || null };
}
