import { MASCOT_MAX, NAME_MAX, SHORT_MAX } from './limits';
import type { Obj } from './parse';
import type { Design, PackTeamInfo, Team } from './types';

export const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

const HEX = /^#[0-9a-fA-F]{6}$/;
const LOGOS = ['logos/home.png', 'logos/away.png'] as const;

function checkText(v: unknown, path: string, max: number, errors: string[]): string {
	const text = typeof v === 'string' ? v.trim() : '';
	if (!text) errors.push(`${path} is required`);
	else if (text.length > max) errors.push(`${path} is ${max} characters at most`);
	return text;
}

// optional; a blank mascot is left out
function checkMascot(v: unknown, path: string, errors: string[]): { mascot?: string } {
	const blank = v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
	return blank ? {} : { mascot: checkText(v, path, MASCOT_MAX, errors) };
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
		...checkMascot(t.mascot, `${path}.mascot`, errors),
		color: checkColor(t.color, `${path}.color`, errors),
		dark: checkColor(t.dark, `${path}.dark`, errors),
		accent: checkColor(t.accent, `${path}.accent`, errors),
		logo: checkLogo(t.logo, `${path}.logo`, errors),
	};
}

export function checkVersion(r: Obj, version: 1 | 2, errors: string[]): void {
	if (r.version !== version) errors.push(`version must be ${version}`);
}

export function checkHeader(r: Obj, errors: string[]): { design: Design; title: string } {
	if (r.design !== 'b' && r.design !== 'c') errors.push('design must be b or c');
	const title = typeof r.title === 'string' ? r.title.trim() : '';
	if (!title) errors.push('title is required');
	return { design: r.design === 'b' ? 'b' : 'c', title };
}

export function checkTeams(r: Obj, errors: string[]): Record<Team, PackTeamInfo> {
	const teams = isObj(r.teams) ? r.teams : {};
	if (!isObj(r.teams)) errors.push('teams is required');
	return { home: checkTeam(teams.home, 'home', errors), away: checkTeam(teams.away, 'away', errors) };
}

export function checkRulesObject(raw: unknown, errors: string[]): Obj {
	if (raw !== undefined && !isObj(raw)) errors.push('rules must be an object');
	return isObj(raw) ? raw : {};
}

// a missing key takes its default; a bad value keeps the default and adds an error
export function checkNumbers<K extends string>(
	src: Obj, ranges: Record<K, [number, number]>, defaults: Record<K, number>, errors: string[],
): Record<K, number> {
	const out = { ...defaults };
	for (const key of Object.keys(ranges) as K[]) {
		const [lo, hi] = ranges[key];
		const v = src[key] ?? defaults[key];
		if (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi) out[key] = v;
		else errors.push(`rules.${key} must be ${lo}-${hi}`);
	}
	return out;
}

export function checkChoice<T extends string | number | boolean>(
	src: Obj, key: string, allowed: readonly T[], fallback: T, message: string, errors: string[],
): T {
	const found = allowed.find((a) => a === (src[key] ?? fallback));
	if (found !== undefined) return found;
	errors.push(message);
	return fallback;
}
