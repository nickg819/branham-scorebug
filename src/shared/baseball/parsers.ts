import { int, name, oneOf, simple, withTeam } from '../parse';
import type { Obj, Parser } from '../parse';
import type { Action } from '../types';
import { BB_RANGES } from './constants';
import type { BaseballRules, PlayKind } from './types';

const PITCHES: readonly string[] = ['ball', 'strike', 'foul', 'looking'];
const PLAYS: readonly string[] = ['out', 'single', 'double', 'triple', 'hr', 'walk', 'ibb', 'hbp', 'error'];
const COUNTS: readonly string[] = ['balls', 'strikes', 'outs'];
const STATS: readonly string[] = ['hits', 'errors'];
const MODES: readonly string[] = ['baseball', 'softball'];
const GAME_TYPES: readonly string[] = ['regular', 'playoff'];

type RangeKey = keyof typeof BB_RANGES;

// one check for a setting, used by the parser and the reducer
export function ruleOk(key: string, value: unknown): value is BaseballRules[keyof BaseballRules] {
	if (key === 'mode') return oneOf(value, MODES);
	if (key === 'gameType') return oneOf(value, GAME_TYPES);
	if (key === 'autoLine') return typeof value === 'boolean';
	return Object.hasOwn(BB_RANGES, key) && int(value, ...BB_RANGES[key as RangeKey]);
}

const delta = (v: unknown): v is 1 | -1 => v === 1 || v === -1;

function play(o: Obj): Action | null {
	const player = o.player === undefined ? '' : name(o.player);
	if (player === null || !oneOf(o.kind, PLAYS)) return null;
	return { type: 'play', kind: o.kind as PlayKind, player };
}

function bbSetting(o: Obj): Action | null {
	if (typeof o.key !== 'string' || !ruleOk(o.key, o.value)) return null;
	return { type: 'bbSetting', key: o.key as keyof BaseballRules, value: o.value };
}

export const BB_PARSERS: Record<string, Parser> = {
	pitch: (o) => (oneOf(o.kind, PITCHES) ? { type: 'pitch', kind: o.kind as 'ball' } : null),
	play,
	countFix: (o) => (oneOf(o.field, COUNTS) && delta(o.delta) ? { type: 'countFix', field: o.field as 'balls', delta: o.delta } : null),
	base: (o) => (int(o.index, 0, 2) ? { type: 'base', index: o.index as 0 } : null),
	clearBases: simple('clearBases'),
	stat: (o) => withTeam(o, (t) => (oneOf(o.key, STATS) && delta(o.delta) ? { type: 'stat', team: t, key: o.key as 'hits', delta: o.delta } : null)),
	pitches: (o) => withTeam(o, (t) => (delta(o.delta) ? { type: 'pitches', team: t, delta: o.delta } : null)),
	pitchingChange: (o) => withTeam(o, (t) => {
		const who = name(o.name);
		return who === null ? null : { type: 'pitchingChange', team: t, name: who };
	}),
	showPitcher: (o) => withTeam(o, (t) => ({ type: 'showPitcher', team: t })),
	lineScore: (o) => (o.on === null || typeof o.on === 'boolean' ? { type: 'lineScore', on: o.on } : null),
	bbSetting,
};
