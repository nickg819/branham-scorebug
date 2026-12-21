import { CLOCK_MAX_MS, NOTE_MAX, PLAYER_MAX, RULE_RANGES, SCORE_RANGE, SOCCER_RANGES } from './limits';
import type { Action, BonusMode, CardKind, Design, Kick, Rules, SoccerRules, Team, TimeoutKind } from './types';

type Obj = Record<string, unknown>;

const TEAMS: readonly string[] = ['home', 'away'];
const KINDS: readonly string[] = ['60', '30'];
const MODES: readonly string[] = ['auto', 'on', 'off'];
const DESIGNS: readonly string[] = ['b', 'c'];
const NOTE_TEAMS: readonly string[] = ['home', 'away', 'none'];
const CARDS: readonly string[] = ['yellow', 'second', 'red'];
const UNCARDS: readonly string[] = ['yellow', 'red'];
const KICKS: readonly string[] = ['make', 'miss'];
const GAME_TYPES: readonly string[] = ['regular', 'playoff'];
const PERIOD_ID = /^(1H|HT|2H|ER|PK|FT|OT[1-4]|OTB[2-4])$/;

const int = (v: unknown, min: number, max: number): v is number =>
	typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const oneOf = (v: unknown, set: readonly string[]): v is string => typeof v === 'string' && set.includes(v);

const team = (o: Obj): Team | null => (oneOf(o.team, TEAMS) ? (o.team as Team) : null);

function withTeam(o: Obj, build: (t: Team) => Action | null): Action | null {
	const t = team(o);
	return t ? build(t) : null;
}

function setting(o: Obj): Action | null {
	const key = o.key;
	if (typeof key !== 'string') return null;
	if (key === 'foulReset') return oneOf(o.value, ['quarter', 'half']) ? { type: 'setting', key, value: o.value } : null;
	if (!Object.hasOwn(RULE_RANGES, key)) return null;
	const [min, max] = RULE_RANGES[key as keyof typeof RULE_RANGES];
	return int(o.value, min, max) ? { type: 'setting', key: key as keyof Rules, value: o.value } : null;
}

function note(o: Obj): Action | null {
	if (typeof o.text !== 'string' || o.text.length > NOTE_MAX || !oneOf(o.team, NOTE_TEAMS)) return null;
	return { type: 'note', text: o.text, team: o.team as Team | 'none' };
}

function soccerSetting(o: Obj): Action | null {
	const key = o.key;
	if (typeof key !== 'string') return null;
	if (key === 'gameType') return oneOf(o.value, GAME_TYPES) ? { type: 'soccerSetting', key, value: o.value } : null;
	if (!Object.hasOwn(SOCCER_RANGES, key)) return null;
	const [min, max] = SOCCER_RANGES[key as keyof typeof SOCCER_RANGES];
	return int(o.value, min, max) ? { type: 'soccerSetting', key: key as keyof SoccerRules, value: o.value } : null;
}

// goal and card names are trimmed; the pending 'player' name is kept as typed
const name = (v: unknown): string | null => (typeof v === 'string' && v.trim().length <= PLAYER_MAX ? v.trim() : null);

function card(o: Obj): Action | null {
	const player = name(o.player);
	if (player === null || !oneOf(o.kind, CARDS) || typeof o.coach !== 'boolean') return null;
	return withTeam(o, (t) => ({ type: 'card', team: t, kind: o.kind as CardKind, player, coach: o.coach as boolean }));
}

type Parser = (o: Obj) => Action | null;

const simple = (type: 'doubleFoul' | 'resetFouls' | 'clockToggle' | 'replay' | 'hideNote' | 'nfhs' | 'resetGame' | 'loadPack' | 'dismissPack' | 'final'): Parser =>
	() => ({ type });

const PARSERS: Record<string, Parser> = {
	score: (o) => withTeam(o, (t) => (int(o.delta, -10, 10) ? { type: 'score', team: t, delta: o.delta } : null)),
	setScore: (o) => withTeam(o, (t) => (int(o.value, ...SCORE_RANGE) ? { type: 'setScore', team: t, value: o.value } : null)),
	foul: (o) => withTeam(o, (t) => (int(o.delta, -10, 10) ? { type: 'foul', team: t, delta: o.delta } : null)),
	setFouls: (o) => withTeam(o, (t) => (int(o.value, ...SCORE_RANGE) ? { type: 'setFouls', team: t, value: o.value } : null)),
	bonus: (o) => withTeam(o, (t) => (oneOf(o.mode, MODES) ? { type: 'bonus', team: t, mode: o.mode as BonusMode } : null)),
	useTimeout: (o) => withTeam(o, (t) => (oneOf(o.kind, KINDS) ? { type: 'useTimeout', team: t, kind: o.kind as TimeoutKind } : null)),
	giveTimeout: (o) => withTeam(o, (t) => (oneOf(o.kind, KINDS) ? { type: 'giveTimeout', team: t, kind: o.kind as TimeoutKind } : null)),
	clockSet: (o) => (int(o.ms, 0, CLOCK_MAX_MS) ? { type: 'clockSet', ms: o.ms } : null),
	clockNudge: (o) => (int(o.ms, -600_000, 600_000) ? { type: 'clockNudge', ms: o.ms } : null),
	period: (o) => (o.step === 1 || o.step === -1 ? { type: 'period', step: o.step } : null),
	visible: (o) => (o.value === undefined ? { type: 'visible' } : typeof o.value === 'boolean' ? { type: 'visible', value: o.value } : null),
	design: (o) => (oneOf(o.value, DESIGNS) ? { type: 'design', value: o.value as Design } : null),
	note,
	setting,
	soccerSetting,
	card,
	goal: (o) => withTeam(o, (t) => { const player = name(o.player); return player === null ? null : { type: 'goal', team: t, player }; }),
	uncard: (o) => withTeam(o, (t) => (oneOf(o.kind, UNCARDS) ? { type: 'uncard', team: t, kind: o.kind as 'yellow' | 'red' } : null)),
	pk: (o) => withTeam(o, (t) => (oneOf(o.result, KICKS) ? { type: 'pk', team: t, result: o.result as Kick } : null)),
	pkUndo: (o) => withTeam(o, (t) => ({ type: 'pkUndo', team: t })),
	setPeriod: (o) => (typeof o.id === 'string' && PERIOD_ID.test(o.id) ? { type: 'setPeriod', id: o.id } : null),
	player: (o) => withTeam(o, (t) => (typeof o.player === 'string' && o.player.length <= PLAYER_MAX ? { type: 'player', team: t, player: o.player } : null)),
	final: simple('final'),
	doubleFoul: simple('doubleFoul'), resetFouls: simple('resetFouls'), clockToggle: simple('clockToggle'), replay: simple('replay'),
	hideNote: simple('hideNote'), nfhs: simple('nfhs'), resetGame: simple('resetGame'), loadPack: simple('loadPack'), dismissPack: simple('dismissPack'),
};

// validates untrusted input; 'tick' is internal and never accepted
export function parseAction(raw: unknown): Action | null {
	if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
	const o = raw as Obj;
	const type = o.type;
	if (typeof type !== 'string' || !Object.hasOwn(PARSERS, type)) return null;
	return PARSERS[type](o);
}
