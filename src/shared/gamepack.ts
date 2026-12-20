import { BRANHAM, NFHS } from './constants';
import { freshGame } from './rules';
import type { Design, GamePack, GameState, PackTeamInfo, Rules, Team } from './types';

export const PACK_FOLDER = 'Branham Scorebug Game';

export const DEFAULT_PACK: GamePack = {
	version: 1,
	sport: 'basketball',
	design: 'c',
	title: 'Branham vs Visitors',
	rules: { ...NFHS },
	teams: {
		home: { name: BRANHAM.name, short: BRANHAM.short, color: BRANHAM.color, dark: BRANHAM.dark, accent: BRANHAM.accent, logo: 'logos/home.png' },
		away: { name: 'VISITORS', short: 'VIS', color: '#4a4d5a', dark: '#2a2c33', accent: '#ffffff', logo: null },
	},
};

type Obj = Record<string, unknown>;
type NumKey = Exclude<keyof Rules, 'foulReset'>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const HEX = /^#[0-9a-fA-F]{6}$/;
const RANGES: Record<NumKey, [number, number]> = {
	periods: [1, 8], periodMin: [1, 20], otMin: [1, 10], to60: [0, 9], to30: [0, 9], otTimeouts: [0, 3], bonusAt: [1, 20],
};
const LOGOS = ['logos/home.png', 'logos/away.png'];

function checkRules(raw: unknown, errors: string[]): Rules {
	const src: Obj = isObj(raw) ? raw : {};
	if (raw !== undefined && !isObj(raw)) errors.push('rules must be an object');
	const rules: Rules = { ...NFHS };
	for (const key of Object.keys(RANGES) as NumKey[]) {
		const [lo, hi] = RANGES[key];
		const v = src[key] ?? NFHS[key];
		if (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi) rules[key] = v;
		else errors.push(`rules.${key} must be ${lo}-${hi}`);
	}
	const reset = src.foulReset ?? NFHS.foulReset;
	if (reset === 'quarter' || reset === 'half') rules.foulReset = reset;
	else errors.push('rules.foulReset must be quarter or half');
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
	if (v === LOGOS[0] || v === LOGOS[1]) return v as PackTeamInfo['logo'];
	errors.push(`${path} must be logos/home.png, logos/away.png or null`);
	return null;
}

function checkTeam(raw: unknown, side: Team, errors: string[]): PackTeamInfo {
	const path = `teams.${side}`;
	const t: Obj = isObj(raw) ? raw : {};
	if (!isObj(raw)) errors.push(`${path} is required`);
	return {
		name: checkText(t.name, `${path}.name`, 30, errors),
		short: checkText(t.short, `${path}.short`, 6, errors),
		color: checkColor(t.color, `${path}.color`, errors),
		dark: checkColor(t.dark, `${path}.dark`, errors),
		accent: checkColor(t.accent, `${path}.accent`, errors),
		logo: checkLogo(t.logo, `${path}.logo`, errors),
	};
}

function checkHeader(r: Obj, errors: string[]): { design: Design; title: string } {
	if (r.version !== 1) errors.push('version must be 1');
	if (r.sport !== 'basketball') errors.push('sport must be basketball');
	if (r.design !== 'b' && r.design !== 'c') errors.push('design must be b or c');
	const title = typeof r.title === 'string' ? r.title.trim() : '';
	if (!title) errors.push('title is required');
	return { design: r.design === 'b' ? 'b' : 'c', title };
}

export function parseGamePack(raw: unknown): { ok: true; pack: GamePack } | { ok: false; errors: string[] } {
	if (!isObj(raw)) return { ok: false, errors: ['game.json must be an object'] };
	const errors: string[] = [];
	const { design, title } = checkHeader(raw, errors);
	const rules = checkRules(raw.rules, errors);
	const teams = isObj(raw.teams) ? raw.teams : {};
	if (!isObj(raw.teams)) errors.push('teams is required');
	const pack: GamePack = {
		version: 1,
		sport: 'basketball',
		design,
		title,
		rules,
		teams: { home: checkTeam(teams.home, 'home', errors), away: checkTeam(teams.away, 'away', errors) },
	};
	return errors.length ? { ok: false, errors } : { ok: true, pack };
}

function hubLogo(logo: PackTeamInfo['logo'], side: Team): string | null {
	return logo ? `/logos/${side}.png` : null;
}

export function packToGame(pack: GamePack): GameState {
	const teams = {
		home: { ...pack.teams.home, logo: hubLogo(pack.teams.home.logo, 'home') },
		away: { ...pack.teams.away, logo: hubLogo(pack.teams.away.logo, 'away') },
	};
	return freshGame({ ...pack.rules }, teams, pack.design);
}
