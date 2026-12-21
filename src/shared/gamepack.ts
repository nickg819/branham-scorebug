import { addedModule, isAdded } from './added-sports';
import { BRANHAM, NEUTRAL_COLORS, NFHS, SOCCER_NFHS } from './constants';
import { RULE_RANGES, SOCCER_RANGES } from './limits';
import { checkChoice, checkHeader, checkNumbers, checkRulesObject, checkTeams, checkVersion, isObj } from './packcheck';
import type { Obj } from './parse';
import { freshGame } from './rules';
import { checkShow, freshShow, type ShowContent } from './show';
import { freshSoccerGame } from './soccer/rules';
import type {
	BasketballPack, BasketballState, GamePack, GameState, PackTeamInfo, Rules, SoccerPack, SoccerRules, SoccerState, Team, TeamInfo,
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

function checkRules(raw: unknown, errors: string[]): Rules {
	const src = checkRulesObject(raw, errors);
	const nums = checkNumbers(src, RULE_RANGES, NFHS, errors);
	const foulReset = checkChoice(src, 'foulReset', ['quarter', 'half'] as const, NFHS.foulReset, 'rules.foulReset must be quarter or half', errors);
	return { ...nums, foulReset };
}

function checkSoccerRules(raw: unknown, errors: string[]): SoccerRules {
	const src = checkRulesObject(raw, errors);
	const nums = checkNumbers(src, SOCCER_RANGES, SOCCER_NFHS, errors);
	const gameType = checkChoice(src, 'gameType', ['regular', 'playoff'] as const, SOCCER_NFHS.gameType, 'rules.gameType must be regular or playoff', errors);
	return { ...nums, gameType };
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

// a sport that is not built yet has no pack parser and reads as basketball, so its packs fail as they always did
function parseBySport(raw: Obj, errors: string[]): GamePack {
	if (raw.sport === 'soccer') return parseSoccer(raw, errors);
	const parsePack = isAdded(raw.sport) ? addedModule(raw.sport).parsePack : null;
	return parsePack ? parsePack(raw, errors) : parseBasketball(raw, errors);
}

export function parseGamePack(raw: unknown): { ok: true; pack: GamePack } | { ok: false; errors: string[] } {
	if (!isObj(raw)) return { ok: false, errors: ['game.json must be an object'] };
	const errors: string[] = [];
	const pack: GamePack = parseBySport(raw, errors);
	if (raw.show !== undefined) pack.show = checkShow(raw.show, errors);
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

// sponsor logos become hub URLs, like the team logos
const hubContent = (c: ShowContent): ShowContent => ({ ...c, sponsors: c.sponsors.map((sp) => ({ ...sp, logo: sp.logo ? `/${sp.logo}` : null })) });

export function packToGame(pack: BasketballPack): BasketballState;
export function packToGame(pack: SoccerPack): SoccerState;
export function packToGame(pack: GamePack): GameState;
export function packToGame(pack: GamePack): GameState {
	const game = sportGame(pack);
	return pack.show ? { ...game, show: freshShow(hubContent(pack.show)) } : game;
}

function sportGame(pack: GamePack): GameState {
	const teams = hubTeams(pack);
	if (pack.sport === 'soccer') return freshSoccerGame({ ...pack.rules }, teams, pack.design);
	if (pack.sport === 'basketball') return freshGame({ ...pack.rules }, teams, pack.design);
	return addedModule(pack.sport).fresh({ ...pack.rules }, teams, pack.design);
}
