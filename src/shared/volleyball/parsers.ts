import { int, name, oneOf, simple, withTeam } from '../parse';
import type { Obj, Parser } from '../parse';
import type { Action, Team } from '../types';
import { HIST_MODES, VB_CHOICES, VB_RANGES } from './constants';
import type { VbCall, VbCardKind, VolleyballRules } from './types';

const CALLS: readonly string[] = ['ace', 'kill', 'block'];
const CARDS: readonly string[] = ['yellow', 'red', 'dq', 'delayW', 'delayP'];
const MAX_SETS = Math.max(...VB_CHOICES.bestOf);

function call(o: Obj): Action | null {
	const player = name(o.player);
	if (player === null || !oneOf(o.call, CALLS)) return null;
	return withTeam(o, (t: Team) => ({ type: 'vbCall', team: t, call: o.call as VbCall, player }));
}

function card(o: Obj): Action | null {
	const player = name(o.player);
	if (player === null || !oneOf(o.kind, CARDS) || typeof o.coach !== 'boolean') return null;
	return withTeam(o, (t) => ({ type: 'vbCard', team: t, kind: o.kind as VbCardKind, player, coach: o.coach as boolean }));
}

const stepper = (type: 'sub' | 'setsWon'): Parser => (o) =>
	withTeam(o, (team) => (o.step === 1 || o.step === -1 ? { type, team, step: o.step } : null));

function vbSetting(o: Obj): Action | null {
	const key = o.key;
	if (typeof key !== 'string') return null;
	const valid = Object.hasOwn(VB_CHOICES, key)
		? VB_CHOICES[key as keyof typeof VB_CHOICES].includes(o.value as number)
		: Object.hasOwn(VB_RANGES, key) && int(o.value, ...VB_RANGES[key as keyof typeof VB_RANGES]);
	return valid ? { type: 'vbSetting', key: key as keyof VolleyballRules, value: o.value as number } : null;
}

export const VOLLEYBALL_PARSERS: Record<string, Parser> = {
	point: (o) => withTeam(o, (t) => ({ type: 'point', team: t })),
	unpoint: (o) => withTeam(o, (t) => ({ type: 'unpoint', team: t })),
	vbCall: call,
	vbCard: card,
	endTimeout: simple('endTimeout'),
	sub: stepper('sub'),
	setsWon: stepper('setsWon'),
	serve: (o) => withTeam(o, (t) => ({ type: 'serve', team: t })),
	setSet: (o) => (int(o.index, 0, MAX_SETS - 1) ? { type: 'setSet', index: o.index } : null),
	hist: (o) => (oneOf(o.mode, HIST_MODES) ? { type: 'hist', mode: o.mode as 'auto' | 'on' | 'off' } : null),
	vbSetting,
};
