import { checkChoice, checkHeader, checkNumbers, checkRulesObject, checkTeams, checkVersion, isObj } from '../packcheck';
import type { Obj } from '../parse';
import type { Team } from '../types';
import { FB_CIF, FB_RANGES } from './constants';
import type { FootballMode, FootballPack, FootballRules, FootballState } from './types';

const TEAMS: readonly Team[] = ['home', 'away'];
const MODES = ['football', 'flag'] as const;
const MERCY_FROM = ['q4', 'h2', 'last2'] as const;
const BALL_PHASES: readonly string[] = ['kickoff', 'downs', 'freekick', 'try1', 'try2'];
const RANGES = Object.fromEntries(Object.entries(FB_RANGES).map(([k, r]) => [k, [r.min, r.max]])) as Record<keyof typeof FB_RANGES, [number, number]>;

// a missing rule takes the CIF default of the pack's mode; a bad one keeps it and adds an error
function checkRules(raw: unknown, errors: string[]): FootballRules {
	const src = checkRulesObject(raw, errors);
	const mode: FootballMode = checkChoice(src, 'mode', MODES, 'football', 'rules.mode must be football or flag', errors);
	const base = FB_CIF[mode];
	const nums = checkNumbers(src, RANGES, base, errors);
	const overtime = checkChoice(src, 'overtime', [true, false] as const, base.overtime, 'rules.overtime must be true or false', errors);
	const mercyFrom = checkChoice(src, 'mercyFrom', MERCY_FROM, base.mercyFrom, 'rules.mercyFrom must be q4, h2 or last2', errors);
	return { ...nums, mode, overtime, mercyFrom };
}

export function parseFootballPack(raw: Obj, errors: string[]): FootballPack {
	checkVersion(raw, 2, errors);
	const { design, title } = checkHeader(raw, errors);
	const rules = checkRules(raw.rules, errors);
	return { version: 2, sport: 'football', design, title, rules, teams: checkTeams(raw, errors) };
}

function missing(part: string): never {
	throw new Error(`state.json has no ${part}`);
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isTeam = (v: unknown): boolean => TEAMS.includes(v as Team);

function checkScores(s: FootballState): void {
	if (!isObj(s.scores)) missing('scores');
	for (const t of TEAMS) {
		const side: unknown = s.scores[t];
		if (!isObj(side) || !isNum(side.score) || !isNum(side.to)) missing('scores');
	}
}

function checkBall(s: FootballState): void {
	const b: unknown = s.ball;
	const ok = isObj(b) && isTeam(b.off) && isNum(b.p) && isNum(b.ltg) && isNum(b.down) && BALL_PHASES.includes(b.phase as string);
	if (!ok) missing('ball');
}

function checkPending(s: FootballState): void {
	if (!isObj(s.pending)) missing('pending');
	for (const t of TEAMS) if (typeof s.pending[t] !== 'string') missing('pending');
}

// throws 'state.json has no ...' for a part a damaged or hand-edited file lacks
export function checkFootballShape(s: FootballState): void {
	if (!isObj(s.rules) || !MODES.includes(s.rules.mode)) missing('rules');
	if (typeof s.period !== 'string') missing('period');
	checkScores(s);
	checkBall(s);
	if (typeof s.flag !== 'boolean') missing('flag');
	if (typeof s.downBar !== 'boolean') missing('downBar');
	if (!isObj(s.rc) || typeof s.rc.latched !== 'boolean') missing('rc');
	if (s.lastScorer !== null && !isTeam(s.lastScorer)) missing('lastScorer');
	checkPending(s);
}
