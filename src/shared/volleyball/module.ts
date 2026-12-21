import { checkChoice, checkHeader, checkNumbers, checkRulesObject, checkTeams, checkVersion, isObj } from '../packcheck';
import { type Obj, int, oneOf } from '../parse';
import type { SportModule } from '../sport-module';
import { HIST_MODES, VB_CHOICES, VB_NFHS, VB_RANGES } from './constants';
import { VOLLEYBALL_PARSERS } from './parsers';
import { reduceVolleyball } from './reducer';
import { freshVolleyball } from './rules';
import type { VbSet, VolleyballPack, VolleyballRules, VolleyballState } from './types';

const SIDES = ['home', 'away'] as const;

const choice = (src: Obj, key: keyof typeof VB_CHOICES, errors: string[]): number =>
	checkChoice(src, key, VB_CHOICES[key], VB_NFHS[key], `rules.${key} must be ${VB_CHOICES[key].join(' or ')}`, errors);

function checkRules(raw: unknown, errors: string[]): VolleyballRules {
	const src = checkRulesObject(raw, errors);
	const nums = checkNumbers(src, VB_RANGES, VB_NFHS, errors);
	const bestOf = choice(src, 'bestOf', errors) as VolleyballRules['bestOf'];
	const winBy = choice(src, 'winBy', errors) as VolleyballRules['winBy'];
	return { ...nums, bestOf, winBy };
}

function parsePack(raw: Obj, errors: string[]): VolleyballPack {
	checkVersion(raw, 2, errors);
	const { design, title } = checkHeader(raw, errors);
	const rules = checkRules(raw.rules, errors);
	return { version: 2, sport: 'volleyball', design, title, rules, teams: checkTeams(raw, errors) };
}

const isTeam = (v: unknown): boolean => oneOf(v, SIDES);
const isTeamOrNone = (v: unknown): boolean => v === null || isTeam(v);
const isCountPair = (v: unknown): boolean => isObj(v) && SIDES.every((t) => int(v[t], 0, Infinity));

function need(ok: boolean, what: string): void {
	if (!ok) throw new Error(`state.json has no ${what}`);
}

function checkSavedRules(raw: unknown): void {
	const errors: string[] = [];
	need(isObj(raw), 'rules');
	const rules = raw as Obj;
	Object.keys(VB_NFHS).forEach((k) => need(rules[k] !== undefined, `rules.${k}`));
	checkRules(rules, errors);
	need(errors.length === 0, `usable rules: ${errors.join(', ')}`);
}

function checkSet(raw: unknown): void {
	const s: Partial<Record<keyof VbSet, unknown>> = isObj(raw) ? raw : {};
	need(Array.isArray(s.log) && s.log.every(isTeam), 'set log');
	need(isCountPair(s.to) && isCountPair(s.subs), 'set timeouts or subs');
	need(isTeam(s.first), 'first server');
	need(isTeamOrNone(s.serve), 'set server');
}

// a damaged file must fail here, not later in the reducer or the views
function checkShape(s: VolleyballState): void {
	checkSavedRules(s.rules);
	need(Array.isArray(s.sets) && s.sets.length > 0, 'sets');
	need(int(s.cur, 0, s.rules.bestOf - 1) && Boolean(s.sets[s.cur]), 'current set');
	s.sets.forEach(checkSet);
	need(isTeamOrNone(s.timeout), 'timeout team');
	need(s.adj === undefined || (isObj(s.adj) && SIDES.every((t) => int(s.adj[t], -s.rules.bestOf, s.rules.bestOf))), 'hand-set sets');
	need(oneOf(s.hist, HIST_MODES), 'set score mode');
	need(isObj(s.pending), 'pending');
	SIDES.forEach((t) => need(typeof s.pending[t] === 'string', `${t} pending name`));
}

// a running timeout cannot resume, so it is dropped; states saved before 1.3 have no hand-set sets
const restore = (s: VolleyballState): VolleyballState => ({ ...s, timeout: null, adj: s.adj ?? { home: 0, away: 0 } });

export const volleyball: SportModule<'volleyball'> = {
	parsers: VOLLEYBALL_PARSERS,
	reduce: reduceVolleyball,
	parsePack,
	fresh: (rules, teams, design) => freshVolleyball(rules, teams, design),
	checkShape,
	restore,
};
