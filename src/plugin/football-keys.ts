import { FIELDS, downText, spotText } from '../shared/football/field';
import { isKick, tryNumber } from '../shared/football/helpers';
import { clockView } from '../shared/football/view';
import { periodLabel } from '../shared/football/periods';
import type { FootballState } from '../shared/football/types';
import { reduce } from '../shared/reducer';
import { other } from '../shared/rules';
import type { Action, Team } from '../shared/types';
import {
	adjustLabel, forTeam, inertFace, NEUTRAL, signed, spec, unitStep, useOne, WHITE, type Builder, type KeyKind, type KeySettings, type KeySpec, type SportKeys,
} from './keyspec';

export type FootballKind = 'fbScore' | 'try' | 'downs' | 'flag' | 'turnover' | 'series' | 'twoMinute' | 'downBar';

// every setting is text, as the inspectors save it
export type FootballSettings = {
	fbScore?: 'touchdown' | 'fieldGoal' | 'safety';
	tryResult?: 'good' | 'one' | 'two' | 'noGood';
	downs?: 'next' | 'first' | '1' | '-1' | '5' | '-5' | '10' | '-10' | 'down-1' | 'togo+1' | 'togo-1';
	turnover?: 'interception' | 'fumble' | 'possession';
	series?: 'kickoff' | 'otSeries' | 'comeback';
};

const FLAG_YELLOW = '#f5c518';
const INK = '#0e0f13';
const GREEN = '#1f7a3a';
const STOPPED = '#7a1f1f';
const OFF = '#3a3b42';
const RETURN_YARD = 20;

const SCORE_TEXT = { touchdown: 'TD', fieldGoal: 'FG', safety: 'SAFETY' } as const;
const TURNOVER_TEXT = { interception: 'INT', fumble: 'FUMBLE', possession: 'SWITCH' } as const;

// a key that would do nothing right now: the inert colors, with its own words
const dim = (top: string, main: string, bottom?: string): KeySpec => ({ ...inertFace(top), main, bottom });

// the press would change the state; the reducer is the only judge
const works = (s: FootballState, a: Action, now: number): boolean => {
	const r = reduce(s, a, now);
	return r.state !== s || r.events.length > 0;
};

const shorts = (s: FootballState): Record<Team, string> => ({ home: s.teams.home.short, away: s.teams.away.short });

const score = forTeam<FootballState>('SCORE', (t, set, s) => {
	const d = unitStep(set.delta);
	if (!d) return useOne('SCORE');
	return spec(s.teams[t].color, s.teams[t].short, signed(d), String(s.scores[t].score));
});

const fbScore = forTeam<FootballState>('SCORE', (t, set, s) => {
	const kind = set.fbScore ?? 'touchdown';
	const { short } = s.teams[t];
	if (kind === 'fieldGoal' && !FIELDS[s.rules.mode].kicking) return dim(short, 'NO FG');
	return spec(s.teams[t].color, short, SCORE_TEXT[kind], String(s.scores[t].score));
});

const timeout = forTeam<FootballState>('TIMEOUT', (t, _set, s) =>
	spec(s.teams[t].color, s.teams[t].short, 'TO', String(s.scores[t].to)));

const clock: Builder<FootballState> = (_set, s, now) => {
	const v = clockView(s, now);
	if (v.brk) return spec(NEUTRAL, 'CLOCK', v.time);
	const running = s.clock.runningSince !== null;
	return spec(running ? GREEN : STOPPED, 'CLOCK', v.time, running ? 'RUNNING' : 'STOPPED');
};

const clockAdjust: Builder<FootballState> = (set, s, now) => {
	const v = clockView(s, now);
	return spec(NEUTRAL, 'CLOCK', adjustLabel(set.seconds), v.time);
};

const period: Builder<FootballState> = (_set, s) => spec(NEUTRAL, 'PERIOD', 'NEXT', periodLabel(s.period));

type DownsKey = NonNullable<FootballSettings['downs']>;
// what each key changes and what it does to it; the rest move the ball
const DOWNS_TEXT: Partial<Record<DownsKey, [top: string, main: string]>> = {
	next: ['DOWN', 'NEXT'], first: ['DOWN', '1ST'], 'down-1': ['DOWN', '-1'], 'togo+1': ['TO GO', '+1'], 'togo-1': ['TO GO', '-1'],
};

// the ball that many yards on; first starts a series there
function moveBall(s: FootballState, yards: number, first = false): Action {
	const { len } = FIELDS[s.rules.mode];
	const p = Math.min(len - 1, Math.max(1, Math.round(s.ball.p) + yards));
	const own = p <= len / 2;
	return { type: 'spot', side: own ? s.ball.off : other(s.ball.off), yard: own ? p : len - p, first };
}

// after a kick a team starts at its own 20 (14 in flag), or that many yards from it
const receive = (s: FootballState, team: Team, yards = 0): Action =>
	({ type: 'receive', team, yard: (FIELDS[s.rules.mode].start ?? RETURN_YARD) + yards });

// every key that moves the ball or calls a down starts the receiving team's series; the corrections have nothing to correct
function kickAction(s: FootballState, what: DownsKey): Action | null {
	const yards = what === 'next' || what === 'first' ? 0 : Number(what);
	return Number.isNaN(yards) ? null : receive(s, other(s.ball.off), yards);
}

// a number moves the ball that many yards on the same down
function downsAction(set: KeySettings, s?: FootballState): Action | null {
	const what = set.downs ?? 'next';
	if (s && isKick(s)) return kickAction(s, what);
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
	const what = set.downs ?? 'next';
	const text = DOWNS_TEXT[what];
	const [top, main] = text ?? ['BALL', signed(what)];
	const a = downsAction(set, s);
	if (!a || !works(s, a, now)) return dim(top, main, tryNumber(s) ? 'EXTRA PT 1ST' : undefined);
	if (a.type === 'receive') return spec(NEUTRAL, 'AFTER KICK', text ? 'START' : main, `${s.teams[a.team].short} ${a.yard}`);
	const field = FIELDS[s.rules.mode];
	return spec(NEUTRAL, top, main, text ? downText(field, s.ball) : spotText(field, s.ball, shorts(s)));
};

// 'good' and 'noGood' are for the try on the field; 'one' and 'two' name their own
function tryAction(set: KeySettings): Extract<Action, { type: 'tryResult' }> {
	const what = set.tryResult ?? 'good';
	const points = what === 'one' ? 1 : what === 'two' ? 2 : undefined;
	return { type: 'tryResult', good: what !== 'noGood', player: '', ...(points && { points }) };
}

const tryKey: Builder<FootballState> = (set, s, now) => {
	const a = tryAction(set);
	const main = a.good ? 'GOOD' : 'NO GOOD';
	const top = (a.points ?? tryNumber(s)) === 2 ? '2-POINT' : 'EXTRA PT';
	const bottom = a.points && `+${a.points}`;
	return works(s, a, now) ? spec(a.good ? GREEN : STOPPED, top, main, bottom) : dim(top, main, bottom);
};

const flag: Builder<FootballState> = (_set, s) =>
	s.flag ? { ...spec(FLAG_YELLOW, 'PENALTY', 'FLAG DOWN', 'CLEAR'), fg: INK } : spec(NEUTRAL, 'PENALTY', 'FLAG', 'THROW');

// framed while the team has the ball; pressing it then starts 1st down where the ball is
function hasBall(team: Team, s: FootballState, now: number): KeySpec {
	const { color, short } = s.teams[team];
	const a = ballTo(s, team);
	if (!a) return dim(short, 'BALL');
	if (a.type === 'receive') return spec(color, short, 'BALL', `AT ${a.yard}`);
	const has = s.ball.off === team;
	return works(s, a, now) || has ? spec(color, short, 'BALL', has ? '1ST HERE' : undefined, has ? WHITE : undefined) : dim(short, 'BALL');
}

const turnover: Builder<FootballState> = (set, s, now) => {
	const kind = set.turnover ?? 'interception';
	if (kind === 'possession' && set.team) return hasBall(set.team, s, now);
	const bottom = `${s.teams[other(s.ball.off)].short} BALL`;
	const a = turnoverAction(kind, s);
	return a && works(s, a, now) ? spec(NEUTRAL, 'TURNOVER', TURNOVER_TEXT[kind], bottom) : dim('TURNOVER', TURNOVER_TEXT[kind], bottom);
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

// gives a team the ball: after a kick at its own yard line, otherwise where the ball is
function ballTo(s: FootballState, team: Team): Action | null {
	if (tryNumber(s)) return null;
	if (isKick(s)) return receive(s, team);
	return s.ball.off === team ? moveBall(s, 0, true) : { type: 'possession', team };
}

// the turnover key's action, given the state it is pressed in; possession with no team is the team without the ball
function turnoverAction(kind: 'interception' | 'fumble' | 'possession', s?: FootballState, team?: Team): Action | null {
	if (kind !== 'possession') return s && isKick(s) ? null : { type: 'turnover', kind };
	return s ? ballTo(s, team || other(s.ball.off)) : null;
}

// an unset setting means what the inspector shows first
const scorer = (set: KeySettings): unknown => ({ type: set.fbScore ?? 'touchdown', team: set.team, player: '' });

function action(kind: KeyKind, set: KeySettings, s?: FootballState): unknown {
	switch (kind) {
		case 'score': return unitStep(set.delta) && { type: 'score', team: set.team, delta: unitStep(set.delta) };
		case 'timeout': return { type: 'teamTimeout', team: set.team };
		case 'period': return { type: 'period', step: 1 };
		case 'fbScore': return scorer(set);
		case 'try': return tryAction(set);
		case 'downs': return downsAction(set, s);
		case 'flag': return { type: 'flag', on: null };
		case 'turnover': return turnoverAction(set.turnover ?? 'interception', s, set.team);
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
