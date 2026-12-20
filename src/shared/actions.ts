import type { Action, BonusMode, Design, Rules, Team, TimeoutKind } from './types';

type Obj = Record<string, unknown>;

const TEAMS: readonly string[] = ['home', 'away'];
const KINDS: readonly string[] = ['60', '30'];
const MODES: readonly string[] = ['auto', 'on', 'off'];
const DESIGNS: readonly string[] = ['b', 'c'];
const NOTE_TEAMS: readonly string[] = ['home', 'away', 'none'];
const NOTE_MAX = 40;

// same ranges as the game pack
const SETTING_RANGES: Record<keyof Omit<Rules, 'foulReset'>, [number, number]> = {
	periods: [1, 8], periodMin: [1, 20], otMin: [1, 10], to60: [0, 9], to30: [0, 9], otTimeouts: [0, 3], bonusAt: [1, 20],
};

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
	if (!Object.hasOwn(SETTING_RANGES, key)) return null;
	const [min, max] = SETTING_RANGES[key as keyof typeof SETTING_RANGES];
	return int(o.value, min, max) ? { type: 'setting', key: key as keyof Rules, value: o.value } : null;
}

function note(o: Obj): Action | null {
	if (typeof o.text !== 'string' || o.text.length > NOTE_MAX || !oneOf(o.team, NOTE_TEAMS)) return null;
	return { type: 'note', text: o.text, team: o.team as Team | 'none' };
}

type Parser = (o: Obj) => Action | null;

const simple = (type: 'doubleFoul' | 'resetFouls' | 'clockToggle' | 'replay' | 'hideNote' | 'nfhs' | 'resetGame' | 'loadPack' | 'dismissPack'): Parser =>
	() => ({ type });

const PARSERS: Record<string, Parser> = {
	score: (o) => withTeam(o, (t) => (int(o.delta, -10, 10) ? { type: 'score', team: t, delta: o.delta } : null)),
	setScore: (o) => withTeam(o, (t) => (int(o.value, 0, 999) ? { type: 'setScore', team: t, value: o.value } : null)),
	foul: (o) => withTeam(o, (t) => (int(o.delta, -10, 10) ? { type: 'foul', team: t, delta: o.delta } : null)),
	setFouls: (o) => withTeam(o, (t) => (int(o.value, 0, 999) ? { type: 'setFouls', team: t, value: o.value } : null)),
	bonus: (o) => withTeam(o, (t) => (oneOf(o.mode, MODES) ? { type: 'bonus', team: t, mode: o.mode as BonusMode } : null)),
	useTimeout: (o) => withTeam(o, (t) => (oneOf(o.kind, KINDS) ? { type: 'useTimeout', team: t, kind: o.kind as TimeoutKind } : null)),
	giveTimeout: (o) => withTeam(o, (t) => (oneOf(o.kind, KINDS) ? { type: 'giveTimeout', team: t, kind: o.kind as TimeoutKind } : null)),
	clockSet: (o) => (int(o.ms, 0, 3_600_000) ? { type: 'clockSet', ms: o.ms } : null),
	clockNudge: (o) => (int(o.ms, -600_000, 600_000) ? { type: 'clockNudge', ms: o.ms } : null),
	period: (o) => (o.step === 1 || o.step === -1 ? { type: 'period', step: o.step } : null),
	visible: (o) => (o.value === undefined ? { type: 'visible' } : typeof o.value === 'boolean' ? { type: 'visible', value: o.value } : null),
	design: (o) => (oneOf(o.value, DESIGNS) ? { type: 'design', value: o.value as Design } : null),
	note,
	setting,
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
