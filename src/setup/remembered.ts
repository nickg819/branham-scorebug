import type { TeamInfo } from '../shared/types';

// Opponents set up before in this browser; a convenience only, the game pack is the source of truth.
export const REMEMBER_KEY = 'branham-setup-teams-v1';
const MAX = 20;
const HEX = /^#[0-9a-fA-F]{6}$/;
const PNG_DATA = 'data:image/png;base64,';
const NAME_MAX = 30; // the game pack limits
const SHORT_MAX = 6;

export type Store = Pick<Storage, 'getItem' | 'setItem'>;
export interface Remembered {
	team: TeamInfo;
	logoDataUrl: string | null;
}

// localStorage can be missing or throw on access (Safari private mode, blocked storage)
function defaultStore(): Store | null {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const isColor = (v: unknown): v is string => typeof v === 'string' && HEX.test(v);

function toEntry(raw: unknown): Remembered | null {
	if (typeof raw !== 'object' || raw === null) return null;
	const { team, logoDataUrl } = raw as { team?: Partial<TeamInfo>; logoDataUrl?: unknown };
	if (!team || !isText(team.name) || !isText(team.short)) return null;
	if (!isColor(team.color) || !isColor(team.dark) || !isColor(team.accent)) return null;
	const logo = typeof logoDataUrl === 'string' && logoDataUrl.startsWith(PNG_DATA) ? logoDataUrl : null;
	const name = team.name.trim().slice(0, NAME_MAX);
	const short = team.short.trim().slice(0, SHORT_MAX);
	return { team: { name, short, color: team.color, dark: team.dark, accent: team.accent, logo: null }, logoDataUrl: logo };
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
export function rememberTeam(t: TeamInfo, logoDataUrl: string | null, store: Store | null = defaultStore()): boolean {
	if (!store) return false;
	const key = t.name.trim().toLowerCase();
	const rest = rememberedTeams(store).filter((r) => r.team.name.trim().toLowerCase() !== key);
	const list = [{ team: { ...t, logo: null }, logoDataUrl }, ...rest].slice(0, MAX);
	for (let n = list.length; n > 0; n--) {
		if (trySave(store, list.slice(0, n))) return true;
	}
	return false;
}
