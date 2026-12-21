import { checkChoice, checkHeader, checkNumbers, checkRulesObject, checkTeams, checkVersion, isObj } from '../packcheck';
import type { Obj } from '../parse';
import type { SportModule } from '../sport-module';
import { VB_CHOICES, VB_NFHS, VB_RANGES } from './constants';
import { VOLLEYBALL_PARSERS } from './parsers';
import { reduceVolleyball } from './reducer';
import { freshVolleyball } from './rules';
import type { VolleyballPack, VolleyballRules, VolleyballState } from './types';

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

const hasList = (v: unknown): boolean => Array.isArray(v);

function checkSet(set: unknown): void {
	const s: Obj = isObj(set) ? set : {};
	if (!hasList(s.log)) throw new Error('state.json has no set log');
	if (!isObj(s.to) || !isObj(s.subs)) throw new Error('state.json has no set timeouts or subs');
}

// a damaged file must fail here, not later in the reducer or the views
function checkShape(s: VolleyballState): void {
	if (!isObj(s.rules)) throw new Error('state.json has no rules');
	if (!hasList(s.sets) || s.sets.length === 0) throw new Error('state.json has no sets');
	if (!Number.isInteger(s.cur) || !s.sets[s.cur]) throw new Error('state.json has no current set');
	s.sets.forEach(checkSet);
	if (!isObj(s.pending)) throw new Error('state.json has no pending');
	for (const t of SIDES) if (typeof s.pending[t] !== 'string') throw new Error(`state.json has no ${t} pending name`);
}

// a running timeout cannot resume, so it is dropped
const restore = (s: VolleyballState): VolleyballState => (s.timeout ? { ...s, timeout: null } : s);

export const volleyball: SportModule<'volleyball'> = {
	parsers: VOLLEYBALL_PARSERS,
	reduce: reduceVolleyball,
	parsePack,
	fresh: (rules, teams, design) => freshVolleyball(rules, teams, design),
	checkShape,
	restore,
};
