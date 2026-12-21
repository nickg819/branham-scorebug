import type { Action, Team } from '../types';
import { int, name, oneOf, simple, withTeam } from '../parse';
import type { Obj, Parser } from '../parse';
import { FB_RANGES } from './constants';
import type { FbPeriod, FootballRules, PenaltyResult, RcMode } from './types';

const SETQUARTER_ID = /^(Q[1-4]|HT|FT|OT([1-9]|1\d|20))$/;
const PENALTY_RESULTS: readonly string[] = ['enforce', 'declined', 'offsetting', 'pickedUp'];
const EFFECTS: readonly string[] = ['none', 'af', 'lod'];
const RC_MODES: readonly string[] = ['auto', 'on', 'off'];
const MODES: readonly string[] = ['football', 'flag'];
const MERCY_FROM: readonly string[] = ['q4', 'h2', 'last2'];
const PENALTY_NAME_MAX = 30;

// the player box is optional; a missing name reads as blank
const player = (o: Obj): string | null => (o.player === undefined ? '' : name(o.player));

// a bare boolean, or null (also when missing) to toggle
const toggle = (v: unknown): boolean | null | undefined => (v === undefined || v === null ? null : typeof v === 'boolean' ? v : undefined);

function scorer(type: 'touchdown' | 'fieldGoal' | 'safety'): Parser {
	return (o) => withTeam(o, (team) => { const p = player(o); return p === null ? null : { type, team, player: p }; });
}

function tryResult(o: Obj): Action | null {
	const p = player(o);
	return typeof o.good === 'boolean' && p !== null ? { type: 'tryResult', good: o.good, player: p } : null;
}

function spot(o: Obj): Action | null {
	if (!oneOf(o.side, ['home', 'away']) || !int(o.yard, 0, 100) || typeof o.first !== 'boolean') return null;
	return { type: 'spot', side: o.side as Team, yard: o.yard, first: o.first };
}

function penalty(o: Obj): Action | null {
	const label = typeof o.name === 'string' && o.name.trim().length <= PENALTY_NAME_MAX ? o.name.trim() : null;
	if (label === null || !oneOf(o.result, PENALTY_RESULTS) || !oneOf(o.effect, EFFECTS) || !int(o.yards, 0, 99)) return null;
	const { result, effect, yards } = o;
	return withTeam(o, (team) => ({ type: 'penalty', result: result as PenaltyResult, name: label, yards, team, effect: effect as 'none' | 'af' | 'lod' }));
}

function footballSetting(o: Obj): Action | null {
	const { key, value } = o;
	if (key === 'overtime') return typeof value === 'boolean' ? { type: 'footballSetting', key, value } : null;
	if (key === 'mercyFrom') return oneOf(value, MERCY_FROM) ? { type: 'footballSetting', key, value } : null;
	if (typeof key !== 'string' || !Object.hasOwn(FB_RANGES, key)) return null;
	const { min, max } = FB_RANGES[key as keyof typeof FB_RANGES];
	return int(value, min, max) ? { type: 'footballSetting', key: key as keyof FootballRules, value } : null;
}

function flagAction(o: Obj): Action | null {
	const on = toggle(o.on);
	return on === undefined ? null : { type: 'flag', on };
}

function downBar(o: Obj): Action | null {
	const on = toggle(o.on);
	return on === undefined ? null : { type: 'downBar', on };
}

export const footballParsers: Record<string, Parser> = {
	touchdown: scorer('touchdown'),
	fieldGoal: scorer('fieldGoal'),
	safety: scorer('safety'),
	tryKind: (o) => (o.points === 1 || o.points === 2 ? { type: 'tryKind', points: o.points } : null),
	tryResult,
	possession: (o) => withTeam(o, (team) => ({ type: 'possession', team })),
	down: (o) => (o.down === 1 || o.down === 2 || o.down === 3 || o.down === 4 ? { type: 'down', down: o.down } : null),
	toGo: (o) => (int(o.yards, 1, 99) ? { type: 'toGo', yards: o.yards } : null),
	spot,
	gain: (o) => (int(o.yards, -99, 99) ? { type: 'gain', yards: o.yards } : null),
	firstDown: simple('firstDown'),
	nextDown: simple('nextDown'),
	turnover: (o) => (o.kind === 'interception' || o.kind === 'fumble' ? { type: 'turnover', kind: o.kind } : null),
	kickoff: simple('kickoff'),
	otSeries: simple('otSeries'),
	comeback: simple('comeback'),
	flag: flagAction,
	penalty,
	twoMinute: simple('twoMinute'),
	runningClock: (o) => (oneOf(o.mode, RC_MODES) ? { type: 'runningClock', mode: o.mode as RcMode } : null),
	setQuarter: (o) => (typeof o.id === 'string' && SETQUARTER_ID.test(o.id) ? { type: 'setQuarter', id: o.id as FbPeriod } : null),
	footballSetting,
	footballMode: (o) => (oneOf(o.mode, MODES) ? { type: 'footballMode', mode: o.mode as 'football' | 'flag' } : null),
	downBar,
};
