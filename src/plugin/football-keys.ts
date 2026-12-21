import { shownCountdown } from '../shared/countdown';
import { FIELDS, downText, spotText } from '../shared/football/field';
import { tryNumber } from '../shared/football/helpers';
import { clockView } from '../shared/football/view';
import { periodLabel } from '../shared/football/periods';
import type { FootballState } from '../shared/football/types';
import { reduce } from '../shared/reducer';
import { other } from '../shared/rules';
import type { Action, Team } from '../shared/types';
import {
	adjustLabel, amount, forTeam, inertFace, NEUTRAL, signed, spec, type Builder, type KeyKind, type KeySettings, type KeySpec, type SportKeys,
} from './keyspec';

export type FootballKind = 'fbScore' | 'try' | 'downs' | 'flag' | 'turnover' | 'series' | 'twoMinute' | 'downBar';

// every setting is text, as the inspectors save it
export type FootballSettings = {
	fbScore?: 'touchdown' | 'fieldGoal' | 'safety';
	tryResult?: 'good' | 'noGood';
	downs?: 'next' | 'first';
	turnover?: 'interception' | 'fumble' | 'possession';
	series?: 'kickoff' | 'otSeries' | 'comeback';
};

const FLAG_YELLOW = '#f5c518';
const INK = '#0e0f13';
const GREEN = '#1f7a3a';
const STOPPED = '#7a1f1f';
const OFF = '#3a3b42';

const SCORE_TEXT = { touchdown: 'TD', fieldGoal: 'FG', safety: 'SAFETY' } as const;
const TURNOVER_TOP = { interception: 'INTERCEPTION', fumble: 'FUMBLE', possession: 'POSSESSION' } as const;

// a key that would do nothing right now: the inert colors, with its own words
const dim = (top: string, main: string, bottom?: string): KeySpec => ({ ...inertFace(top), main, bottom });

// the press would change the state; the reducer is the only judge
const works = (s: FootballState, a: Action, now: number): boolean => {
	const r = reduce(s, a, now);
	return r.state !== s || r.events.length > 0;
};

const shorts = (s: FootballState): Record<Team, string> => ({ home: s.teams.home.short, away: s.teams.away.short });

const score = forTeam<FootballState>('SCORE', (t, set, s) => {
	const d = amount(set);
	if (d !== 1 && d !== -1) return spec(NEUTRAL, 'SCORE', '?', 'USE +1/-1');
	return spec(s.teams[t].color, s.teams[t].short, String(s.scores[t].score), signed(d));
});

const fbScore = forTeam<FootballState>('SCORE', (t, set, s) => {
	const kind = set.fbScore;
	if (!kind) return spec(NEUTRAL, 'SCORE', '?');
	const { short } = s.teams[t];
	if (kind === 'fieldGoal' && !FIELDS[s.rules.mode].kicking) return dim(short, 'NO FG', 'FG');
	return spec(s.teams[t].color, short, String(s.scores[t].score), SCORE_TEXT[kind]);
});

const timeout = forTeam<FootballState>('TIMEOUT', (t, _set, s) =>
	spec(s.teams[t].color, `${s.teams[t].short} TO`, String(s.scores[t].to)));

const clock: Builder<FootballState> = (_set, s, now) => {
	const v = clockView(s, now);
	if (v.brk) return spec(NEUTRAL, 'CLOCK', v.time);
	const running = s.clock.runningSince !== null;
	return spec(running ? GREEN : STOPPED, 'CLOCK', v.time, running ? 'RUNNING' : 'STOPPED');
};

const clockAdjust: Builder<FootballState> = (set, s, now) => {
	const v = clockView(s, now);
	return spec(NEUTRAL, 'CLOCK', v.time, adjustLabel(set.seconds));
};

const period: Builder<FootballState> = (_set, s) => spec(NEUTRAL, 'PERIOD', periodLabel(s.period), 'NEXT');

const downs: Builder<FootballState> = (set, s, now) => {
	const first = set.downs === 'first';
	const top = first ? 'FIRST DOWN' : 'NEXT DOWN';
	if (!works(s, { type: first ? 'firstDown' : 'nextDown' }, now)) return dim(top, '-');
	return spec(NEUTRAL, top, downText(FIELDS[s.rules.mode], s.ball), spotText(FIELDS[s.rules.mode], s.ball, shorts(s)));
};

const tryKey: Builder<FootballState> = (set, s, now) => {
	const good = set.tryResult !== 'noGood';
	const n = tryNumber(s);
	if (!n || !works(s, { type: 'tryResult', good, player: '' }, now)) return dim('TRY', '-');
	return spec(good ? GREEN : STOPPED, FIELDS[s.rules.mode].tries[n].label, good ? 'GOOD' : 'NO GOOD');
};

const flag: Builder<FootballState> = (_set, s) =>
	s.flag ? { ...spec(FLAG_YELLOW, 'PENALTY', 'FLAG DOWN', 'CLEAR'), fg: INK } : spec(NEUTRAL, 'PENALTY', 'FLAG', 'THROW');

const turnover: Builder<FootballState> = (set, s, now) => {
	const kind = set.turnover;
	if (!kind) return spec(NEUTRAL, 'TURNOVER', '?');
	const main = s.teams[other(s.ball.off)].short;
	const a = turnoverAction(kind, s);
	return a && works(s, a, now) ? spec(NEUTRAL, TURNOVER_TOP[kind], main) : dim(TURNOVER_TOP[kind], main);
};

const SERIES_TEXT = { kickoff: 'KICKOFF', otSeries: 'OT SERIES', comeback: 'COMEBACK' } as const;

const series: Builder<FootballState> = (set, s, now) => {
	const kind = set.series;
	if (!kind) return spec(NEUTRAL, 'SERIES', '?');
	const main = kind === 'kickoff' && !FIELDS[s.rules.mode].kicking ? 'NO KICKOFF' : SERIES_TEXT[kind];
	return works(s, { type: kind }, now) ? spec(NEUTRAL, 'SERIES', main) : dim('SERIES', main);
};

const twoMinute: Builder<FootballState> = (_set, s, now) => {
	if (s.rules.mode !== 'flag') return dim('TWO-MINUTE', '-');
	return works(s, { type: 'twoMinute' }, now) ? spec(NEUTRAL, 'TWO-MINUTE', '2:00 TO') : dim('TWO-MINUTE', '2:00 TO');
};

const downBar: Builder<FootballState> = (_set, s) => spec(s.downBar ? GREEN : OFF, 'DOWN BAR', s.downBar ? 'SHOWN' : 'HIDDEN');

// the turnover key's action, given the state it is pressed in
function turnoverAction(kind: 'interception' | 'fumble' | 'possession', s?: FootballState): Action | null {
	if (kind !== 'possession') return { type: 'turnover', kind };
	return s ? { type: 'possession', team: other(s.ball.off) } : null;
}

const scorer = (set: KeySettings): unknown =>
	set.fbScore ? { type: set.fbScore, team: set.team, player: '' } : null;

function action(kind: KeyKind, set: KeySettings, s?: FootballState): unknown {
	switch (kind) {
		case 'score': return amount(set) === 1 || amount(set) === -1 ? { type: 'score', team: set.team, delta: amount(set) } : null;
		case 'timeout': return { type: 'teamTimeout', team: set.team };
		case 'period': return { type: 'period', step: 1 };
		case 'fbScore': return scorer(set);
		case 'try': return set.tryResult ? { type: 'tryResult', good: set.tryResult === 'good', player: '' } : null;
		case 'downs': return set.downs ? { type: set.downs === 'first' ? 'firstDown' : 'nextDown' } : null;
		case 'flag': return { type: 'flag', on: null };
		case 'turnover': return set.turnover ? turnoverAction(set.turnover, s) : null;
		case 'series': return set.series ? { type: set.series } : null;
		case 'twoMinute': return { type: 'twoMinute' };
		case 'downBar': return { type: 'downBar', on: null };
		default: return null;
	}
}

export const FOOTBALL_KEYS: SportKeys<FootballState> = {
	label: 'FOOTBALL',
	faces: { score, fbScore, timeout, clock, clockAdjust, period, downs, try: tryKey, flag, turnover, series, twoMinute, downBar },
	action,
	dryRun: true,
};
