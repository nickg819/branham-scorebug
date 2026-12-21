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
	downs?: 'next' | 'first' | '1' | '-1' | '5' | '-5' | '10' | '-10' | 'down-1' | 'togo+1' | 'togo-1';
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
	const kind = set.fbScore ?? 'touchdown';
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

type DownsKey = NonNullable<FootballSettings['downs']>;
const DOWNS_TOP: Partial<Record<DownsKey, string>> = {
	next: 'NEXT DOWN', first: 'FIRST DOWN', 'down-1': 'DOWN -1', 'togo+1': 'TO GO +1', 'togo-1': 'TO GO -1',
};

function moveBall(s: FootballState, yards: number): Action | null {
	if (!yards) return null;
	const { len } = FIELDS[s.rules.mode];
	const p = Math.min(len - 1, Math.max(1, Math.round(s.ball.p) + yards));
	const own = p <= len / 2;
	return { type: 'spot', side: own ? s.ball.off : other(s.ball.off), yard: own ? p : len - p, first: false };
}

// a number moves the ball that many yards on the same down
function downsAction(set: KeySettings, s?: FootballState): Action | null {
	const what = set.downs ?? 'next';
	if (what === 'next') return { type: 'nextDown' };
	if (what === 'first') return { type: 'firstDown' };
	if (!s || s.ball.phase !== 'downs') return null;
	const toGo = Math.ceil(s.ball.ltg - s.ball.p);
	switch (what) {
		case 'down-1': return s.ball.down > 1 ? { type: 'down', down: (s.ball.down - 1) as 1 | 2 | 3 } : null;
		case 'togo+1': return { type: 'toGo', yards: toGo + 1 };
		case 'togo-1': return toGo > 1 ? { type: 'toGo', yards: toGo - 1 } : null;
		default: return moveBall(s, Number(what));
	}
}

const downs: Builder<FootballState> = (set, s, now) => {
	const top = DOWNS_TOP[set.downs ?? 'next'] ?? `BALL ${signed(set.downs)}`;
	const a = downsAction(set, s);
	if (!a || !works(s, a, now)) return dim(top, '-');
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
	const kind = set.turnover ?? 'interception';
	const main = s.teams[other(s.ball.off)].short;
	const a = turnoverAction(kind, s);
	return a && works(s, a, now) ? spec(NEUTRAL, TURNOVER_TOP[kind], main) : dim(TURNOVER_TOP[kind], main);
};

const SERIES_TEXT = { kickoff: 'KICKOFF', otSeries: 'OT SERIES', comeback: 'COMEBACK' } as const;

const series: Builder<FootballState> = (set, s, now) => {
	const kind = set.series ?? 'kickoff';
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

// an unset setting means what the inspector shows first
const scorer = (set: KeySettings): unknown => ({ type: set.fbScore ?? 'touchdown', team: set.team, player: '' });

function action(kind: KeyKind, set: KeySettings, s?: FootballState): unknown {
	switch (kind) {
		case 'score': return amount(set) === 1 || amount(set) === -1 ? { type: 'score', team: set.team, delta: amount(set) } : null;
		case 'timeout': return { type: 'teamTimeout', team: set.team };
		case 'period': return { type: 'period', step: 1 };
		case 'fbScore': return scorer(set);
		case 'try': return { type: 'tryResult', good: set.tryResult !== 'noGood', player: '' };
		case 'downs': return downsAction(set, s);
		case 'flag': return { type: 'flag', on: null };
		case 'turnover': return turnoverAction(set.turnover ?? 'interception', s);
		case 'series': return { type: set.series ?? 'kickoff' };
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
