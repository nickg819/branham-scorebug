import { BRANHAM, NEUTRAL_COLORS, NFHS, SOCCER_NFHS } from './constants';
import { NAME_MAX, RULE_RANGES, SHORT_MAX, SOCCER_RANGES, type RuleNumKey } from './limits';
import { freshGame } from './rules';
import { freshSoccerGame } from './soccer/rules';
import type {
	BasketballPack, BasketballState, Design, GamePack, GameState, PackTeamInfo, Rules, SoccerPack, SoccerRules, SoccerState, Team, TeamInfo,
} from './types';

export const PACK_FOLDER = 'Branham Scorebug Game';

export const DEFAULT_PACK: BasketballPack = {
	version: 1,
	sport: 'basketball',
	design: 'c',
	title: 'Branham vs Visitors',
	rules: { ...NFHS },
	teams: {
		home: { name: BRANHAM.name, short: BRANHAM.short, color: BRANHAM.color, dark: BRANHAM.dark, accent: BRANHAM.accent, logo: 'logos/home.png' },
		away: { name: 'VISITORS', short: 'VIS', ...NEUTRAL_COLORS, logo: null },
	},
};

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const HEX = /^#[0-9a-fA-F]{6}$/;
const LOGOS = ['logos/home.png', 'logos/away.png'] as const;

function checkRules(raw: unknown, errors: string[]): Rules {
	const src: Obj = isObj(raw) ? raw : {};
	if (raw !== undefined && !isObj(raw)) errors.push('rules must be an object');
	const rules: Rules = { ...NFHS };
	for (const key of Object.keys(RULE_RANGES) as RuleNumKey[]) {
		const [lo, hi] = RULE_RANGES[key];
		const v = src[key] ?? NFHS[key];
		if (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi) rules[key] = v;
		else errors.push(`rules.${key} must be ${lo}-${hi}`);
	}
	const reset = src.foulReset ?? NFHS.foulReset;
	if (reset === 'quarter' || reset === 'half') rules.foulReset = reset;
	else errors.push('rules.foulReset must be quarter or half');
	return rules;
}

type SoccerRuleKey = keyof typeof SOCCER_RANGES;

function checkSoccerRules(raw: unknown, errors: string[]): SoccerRules {
	const src: Obj = isObj(raw) ? raw : {};
	if (raw !== undefined && !isObj(raw)) errors.push('rules must be an object');
	const rules: SoccerRules = { ...SOCCER_NFHS };
	for (const key of Object.keys(SOCCER_RANGES) as SoccerRuleKey[]) {
		const [lo, hi] = SOCCER_RANGES[key];
		const v = src[key] ?? SOCCER_NFHS[key];
		if (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi) rules[key] = v;
		else errors.push(`rules.${key} must be ${lo}-${hi}`);
	}
	const type = src.gameType ?? SOCCER_NFHS.gameType;
	if (type === 'regular' || type === 'playoff') rules.gameType = type;
	else errors.push('rules.gameType must be regular or playoff');
	return rules;
}

function checkText(v: unknown, path: string, max: number, errors: string[]): string {
	const text = typeof v === 'string' ? v.trim() : '';
	if (!text) errors.push(`${path} is required`);
	else if (text.length > max) errors.push(`${path} is ${max} characters at most`);
	return text;
}

function checkColor(v: unknown, path: string, errors: string[]): string {
	if (typeof v === 'string' && HEX.test(v)) return v.toLowerCase();
	errors.push(`${path} must be #rrggbb`);
	return '';
}

function checkLogo(v: unknown, path: string, errors: string[]): PackTeamInfo['logo'] {
	if (v === null || v === undefined) return null;
	const found = LOGOS.find((l) => l === v);
	if (found) return found;
	errors.push(`${path} must be logos/home.png, logos/away.png or null`);
	return null;
}

function checkTeam(raw: unknown, side: Team, errors: string[]): PackTeamInfo {
	const path = `teams.${side}`;
	const t: Obj = isObj(raw) ? raw : {};
	if (!isObj(raw)) errors.push(`${path} is required`);
	return {
		name: checkText(t.name, `${path}.name`, NAME_MAX, errors),
		short: checkText(t.short, `${path}.short`, SHORT_MAX, errors),
		color: checkColor(t.color, `${path}.color`, errors),
		dark: checkColor(t.dark, `${path}.dark`, errors),
		accent: checkColor(t.accent, `${path}.accent`, errors),
		logo: checkLogo(t.logo, `${path}.logo`, errors),
	};
}

function checkVersion(r: Obj, version: 1 | 2, errors: string[]): void {
	if (r.version !== version) errors.push(`version must be ${version}`);
}

function checkHeader(r: Obj, errors: string[]): { design: Design; title: string } {
	if (r.design !== 'b' && r.design !== 'c') errors.push('design must be b or c');
	const title = typeof r.title === 'string' ? r.title.trim() : '';
	if (!title) errors.push('title is required');
	return { design: r.design === 'b' ? 'b' : 'c', title };
}

function checkTeams(r: Obj, errors: string[]): Record<Team, PackTeamInfo> {
	const teams = isObj(r.teams) ? r.teams : {};
	if (!isObj(r.teams)) errors.push('teams is required');
	return { home: checkTeam(teams.home, 'home', errors), away: checkTeam(teams.away, 'away', errors) };
}

// a missing sport reads as basketball, as packs made before soccer have none
function parseBasketball(raw: Obj, errors: string[]): BasketballPack {
	checkVersion(raw, 1, errors);
	if (raw.sport !== undefined && raw.sport !== 'basketball') errors.push('sport must be basketball');
	const { design, title } = checkHeader(raw, errors);
	const rules = checkRules(raw.rules, errors);
	return { version: 1, sport: 'basketball', design, title, rules, teams: checkTeams(raw, errors) };
}

function parseSoccer(raw: Obj, errors: string[]): SoccerPack {
	checkVersion(raw, 2, errors);
	const { design, title } = checkHeader(raw, errors);
	const rules = checkSoccerRules(raw.rules, errors);
	return { version: 2, sport: 'soccer', design, title, rules, teams: checkTeams(raw, errors) };
}

export function parseGamePack(raw: unknown): { ok: true; pack: GamePack } | { ok: false; errors: string[] } {
	if (!isObj(raw)) return { ok: false, errors: ['game.json must be an object'] };
	const errors: string[] = [];
	const pack = raw.sport === 'soccer' ? parseSoccer(raw, errors) : parseBasketball(raw, errors);
	return errors.length ? { ok: false, errors } : { ok: true, pack };
}

function hubLogo(logo: PackTeamInfo['logo']): string | null {
	return logo ? `/${logo}` : null;
}

function hubTeams(pack: GamePack): Record<Team, TeamInfo> {
	return {
		home: { ...pack.teams.home, logo: hubLogo(pack.teams.home.logo) },
		away: { ...pack.teams.away, logo: hubLogo(pack.teams.away.logo) },
	};
}

export function packToGame(pack: BasketballPack): BasketballState;
export function packToGame(pack: SoccerPack): SoccerState;
export function packToGame(pack: GamePack): GameState;
export function packToGame(pack: GamePack): GameState {
	const teams = hubTeams(pack);
	if (pack.sport === 'soccer') return freshSoccerGame({ ...pack.rules }, teams, pack.design);
	return freshGame({ ...pack.rules }, teams, pack.design);
}
