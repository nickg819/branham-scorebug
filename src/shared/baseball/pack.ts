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
const missing = (what: string): never => { throw new Error(`state.json has no ${what}`); };

function checkBases(bases: unknown): void {
	if (!Array.isArray(bases) || bases.length !== 3 || bases.some((b) => typeof b !== 'boolean')) missing('bases');
}

function checkSide(s: BaseballState, t: Team): void {
	const team = s.scores[t];
	if (!isObj(team)) missing(`${t} team`);
	if (!Array.isArray(team.line)) missing(`${t} line`);
	if (!isObj(team.pitcher)) missing(`${t} pitcher`);
	if (typeof s.pending[t] !== 'string') missing(`${t} pending name`);
}

// throws 'state.json has no ...' for a hand-edited or damaged file
export function checkBaseballShape(s: BaseballState): void {
	if (!isObj(s.scores)) missing('scores');
	checkBases(s.bases);
	if (!isObj(s.line)) missing('line');
	if (!isObj(s.pending)) missing('pending');
	if (typeof s.inning !== 'number') missing('inning');
	for (const t of SIDES) checkSide(s, t);
}
