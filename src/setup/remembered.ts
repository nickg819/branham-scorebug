import { MASCOT_MAX, NAME_MAX, SHORT_MAX } from '../shared/limits';
import type { TeamInfo } from '../shared/types';

// Opponents set up before in this browser; a convenience only, the game pack is the source of truth.
export const REMEMBER_KEY = 'branham-setup-teams-v1';
const MAX = 20;
const HEX = /^#[0-9a-fA-F]{6}$/;
export const PNG_DATA = 'data:image/png;base64,';

export type Store = Pick<Storage, 'getItem' | 'setItem'>;
export interface Remembered {
	team: TeamInfo;
	logoDataUrl: string | null;
	markDataUrl?: string; // the logo without its circle, when the circle follows the team colors
}

// localStorage can be missing or throw on access (Safari private mode, blocked storage)
export function defaultStore(): Store | null {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const isPng = (v: unknown): v is string => typeof v === 'string' && v.startsWith(PNG_DATA);
const isColor = (v: unknown): v is string => typeof v === 'string' && HEX.test(v);

function toEntry(raw: unknown): Remembered | null {
	if (typeof raw !== 'object' || raw === null) return null;
	const { team, logoDataUrl, markDataUrl } = raw as { team?: Partial<TeamInfo>; logoDataUrl?: unknown; markDataUrl?: unknown };
	if (!team || !isText(team.name) || !isText(team.short)) return null;
	if (!isColor(team.color) || !isColor(team.dark) || !isColor(team.accent)) return null;
	const name = team.name.trim().slice(0, NAME_MAX);
	const short = team.short.trim().slice(0, SHORT_MAX);
	const mascot = isText(team.mascot) ? { mascot: team.mascot.trim().slice(0, MASCOT_MAX) } : {};
	const kept: TeamInfo = { name, short, ...mascot, color: team.color, dark: team.dark, accent: team.accent, logo: null };
	return { team: kept, logoDataUrl: isPng(logoDataUrl) ? logoDataUrl : null, ...(isPng(markDataUrl) && { markDataUrl }) };
}

export function rememberedTeams(store: Store | null = defaultStore()): Remembered[] {
	try {
		const list: unknown = JSON.parse(store?.getItem(REMEMBER_KEY) ?? '[]');
		return Array.isArray(list) ? list.map(toEntry).filter((e): e is Remembered => e !== null) : [];
	} catch {
		return [];
	}
}

function trySave(store: Store, list: Remembered[]): boolean {
	try {
		store.setItem(REMEMBER_KEY, JSON.stringify(list));
		return true;
	} catch {
		return false;
	}
}

// most recent first, one entry per name (case ignored); when storage is full the oldest go first.
// false when the browser would not store even this team
export function rememberTeam(t: TeamInfo, logoDataUrl: string | null, store: Store | null = defaultStore(), markDataUrl?: string): boolean {
	if (!store) return false;
	const key = t.name.trim().toLowerCase();
	const rest = rememberedTeams(store).filter((r) => r.team.name.trim().toLowerCase() !== key);
	const list = [{ team: { ...t, logo: null }, logoDataUrl, markDataUrl }, ...rest].slice(0, MAX);
	for (let n = list.length; n > 0; n--) {
		if (trySave(store, list.slice(0, n))) return true;
	}
	return false;
}
