import { checkChoice, checkHeader, checkNumbers, checkRulesObject, checkTeams, checkVersion } from '../packcheck';
import type { Obj } from '../parse';
import type { Team } from '../types';
import { BB_DEFAULTS, BB_RANGES } from './constants';
import { presetFor } from './rules';
import type { BaseballPack, BaseballRules, BaseballState } from './types';

const SIDES: readonly Team[] = ['home', 'away'];

// a missing number takes the preset for the pack's mode and game type
function checkRules(raw: unknown, errors: string[]): BaseballRules {
	const src = checkRulesObject(raw, errors);
	const mode = checkChoice(src, 'mode', ['baseball', 'softball'] as const, BB_DEFAULTS.mode, 'rules.mode must be baseball or softball', errors);
	const gameType = checkChoice(src, 'gameType', ['regular', 'playoff'] as const, BB_DEFAULTS.gameType, 'rules.gameType must be regular or playoff', errors);
	const defaults = { innings: BB_DEFAULTS.innings, ...presetFor(mode, gameType) };
	const nums = checkNumbers(src, BB_RANGES, defaults, errors);
	const autoLine = checkChoice(src, 'autoLine', [true, false] as const, BB_DEFAULTS.autoLine, 'rules.autoLine must be true or false', errors);
	return { mode, gameType, autoLine, ...nums };
}

export function parseBaseballPack(raw: Obj, errors: string[]): BaseballPack {
	checkVersion(raw, 2, errors);
	const { design, title } = checkHeader(raw, errors);
	const rules = checkRules(raw.rules, errors);
	return { version: 2, sport: 'baseball', design, title, rules, teams: checkTeams(raw, errors) };
}

const isObj = (v: unknown): boolean => typeof v === 'object' && v !== null;
const isNum = (v: unknown): boolean => typeof v === 'number';
const missing = (what: string): never => { throw new Error(`state.json has no ${what}`); };

type Loose = Record<string, unknown>;

// name, then what makes the value fit; the first misfit is reported
const TOP_CHECKS: [string, (v: unknown) => boolean][] = [
	['scores', isObj], ['line', isObj], ['pending', isObj], ['rules', isObj], ['inning', isNum],
	['half', (v) => v === 'top' || v === 'bottom'], ['phase', (v) => v === 'play' || v === 'break' || v === 'final'],
	['balls', isNum], ['strikes', isNum], ['outs', isNum],
	['bases', (v) => Array.isArray(v) && v.length === 3 && v.every((b) => typeof b === 'boolean')],
];

const SIDE_CHECKS: [string, (t: Loose) => boolean][] = [
	['line', (t) => Array.isArray(t.line) && t.line.every(isNum)],
	['pitcher', (t) => isObj(t.pitcher)],
	['pitcher name', (t) => isObj(t.pitcher) && typeof (t.pitcher as Loose).name === 'string'],
	['hits', (t) => isNum(t.hits)],
	['errors', (t) => isNum(t.errors)],
	['pitches', (t) => isObj(t.pitcher) && isNum((t.pitcher as Loose).pitches)],
];

function checkSide(s: BaseballState, t: Team): void {
	const team = s.scores[t] as unknown as Loose;
	if (!isObj(team)) missing(`${t} team`);
	for (const [what, ok] of SIDE_CHECKS) if (!ok(team)) missing(`${t} ${what}`);
	if (typeof s.pending[t] !== 'string') missing(`${t} pending name`);
}

// throws 'state.json has no ...' for a hand-edited or damaged file
export function checkBaseballShape(s: BaseballState): void {
	for (const [what, ok] of TOP_CHECKS) if (!ok((s as unknown as Loose)[what])) missing(what);
	for (const key of Object.keys(BB_RANGES)) if (!isNum((s.rules as unknown as Loose)[key])) missing(`rules ${key}`);
	for (const t of SIDES) checkSide(s, t);
}
