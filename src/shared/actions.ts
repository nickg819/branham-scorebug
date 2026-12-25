import { ADDED } from './added-sports';
import { CLOCK_MAX_MS, NOTE_MAX, PLAYER_MAX, RULE_RANGES, SCORE_RANGE, SOCCER_RANGES } from './limits';
import { isView, parseLayout } from './layout';
import { int, name, oneOf, simple, withTeam } from './parse';
import type { Obj, Parser } from './parse';
import { ANNOUNCER_MAX, LOWERS, MESSAGE_MAX, MESSAGES_MAX, SLATES, type LowerKind, type SlateKind } from './show';
import { parseRows, PLAYER_ID_MAX, STAT_FORMS, TOPIC_MAX, type StatForm } from './stats';
import type { Action, BonusMode, CardKind, Design, Kick, Rules, SoccerRules, Sport, Team, TimeoutKind } from './types';

const KINDS: readonly string[] = ['60', '30'];
const MODES: readonly string[] = ['auto', 'on', 'off'];
const DESIGNS: readonly string[] = ['b', 'c'];
const NOTE_TEAMS: readonly string[] = ['home', 'away', 'none'];
const CARDS: readonly string[] = ['yellow', 'second', 'red'];
const UNCARDS: readonly string[] = ['yellow', 'red'];
const KICKS: readonly string[] = ['make', 'miss'];
export const SPORTS: readonly string[] = ['basketball', 'soccer', ...Object.keys(ADDED)];
const GAME_TYPES: readonly string[] = ['regular', 'playoff'];
const PERIOD_ID = /^(1H|HT|2H|ER|PK|FT|OT[1-4]|OTB[2-4])$/;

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

function card(o: Obj): Action | null {
	const player = name(o.player);
	if (player === null || !oneOf(o.kind, CARDS) || typeof o.coach !== 'boolean') return null;
	return withTeam(o, (t) => ({ type: 'card', team: t, kind: o.kind as CardKind, player, coach: o.coach as boolean }));
}

// the parsers every sport shares, basketball's and soccer's own among them
export const PARSERS: Record<string, Parser> = {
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
	teamTimeout: (o) => withTeam(o, (t) => ({ type: 'teamTimeout', team: t })),
	teamTimeoutBack: (o) => withTeam(o, (t) => ({ type: 'teamTimeoutBack', team: t })),
	slate: (o) => (oneOf(o.kind, SLATES) ? { type: 'slate', kind: o.kind as SlateKind } : null),
	lower: (o) => (oneOf(o.kind, LOWERS) ? { type: 'lower', kind: o.kind as LowerKind } : null),
	skipMessage: simple('skipMessage'), clearShow: simple('clearShow'),
	addMessage: (o) => (typeof o.text === 'string' && o.text.trim() && o.text.trim().length <= MESSAGE_MAX && typeof o.show === 'boolean'
		? { type: 'addMessage', text: o.text.trim(), show: o.show } : null),
	removeMessage: (o) => (Number.isInteger(o.index) && (o.index as number) >= 0 && (o.index as number) < MESSAGES_MAX
		? { type: 'removeMessage', index: o.index as number } : null),
	setAnnouncer: (o) => (typeof o.name === 'string' && o.name.trim().length <= ANNOUNCER_MAX ? { type: 'setAnnouncer', name: o.name.trim() } : null),
	layout, showStat, saveStats, clearStats: simple('clearStats'),
	autoCards: (o) => (typeof o.value === 'boolean' ? { type: 'autoCards', value: o.value } : null),
	winter: (o) => (typeof o.value === 'boolean' ? { type: 'winter', value: o.value } : null),
	doubleFoul: simple('doubleFoul'), resetFouls: simple('resetFouls'), clockToggle: simple('clockToggle'), replay: simple('replay'),
	hideNote: simple('hideNote'), horn: simple('horn'), nfhs: simple('nfhs'), resetGame: simple('resetGame'), loadPack: simple('loadPack'), dismissPack: simple('dismissPack'),
	startSport: (o) => (oneOf(o.sport, SPORTS) ? { type: 'startSport', sport: o.sport as Sport } : null),
};

function layout(o: Obj): Action | null {
	if (!oneOf(o.sport, SPORTS) || !isView(o.view)) return null;
	const columns = o.columns === null ? null : parseLayout(o.columns, o.view);
	if (o.columns !== null && !columns) return null;
	return { type: 'layout', sport: o.sport as Sport, view: o.view, columns };
}

function saveStats(o: Obj): Action | null {
	if (!oneOf(o.sport, SPORTS)) return null;
	const sport = o.sport as Sport;
	const rows = parseRows(o.rows, sport);
	return rows ? { type: 'saveStats', sport, rows } : null;
}

function showStat(o: Obj): Action | null {
	if (!oneOf(o.form, STAT_FORMS) || typeof o.player !== 'string' || o.player.length > PLAYER_ID_MAX) return null;
	if (typeof o.topic !== 'string' || o.topic.length > TOPIC_MAX) return null;
	return { type: 'showStat', form: o.form as StatForm, player: o.player, topic: o.topic };
}

function parserFor(type: string): Parser | null {
	if (Object.hasOwn(PARSERS, type)) return PARSERS[type];
	for (const m of Object.values(ADDED)) if (Object.hasOwn(m.parsers, type)) return m.parsers[type];
	return null;
}

// validates untrusted input; 'tick' is internal and never accepted
export function parseAction(raw: unknown): Action | null {
	if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
	const o = raw as Obj;
	const parser = typeof o.type === 'string' ? parserFor(o.type) : null;
	return parser ? parser(o) : null;
}
