import { bytesToDataUrl, dataUrlToBytes } from './page/image';
import { PNG_DATA, defaultStore, type Store } from './remembered';

export type { Store } from './remembered';
import { ANNOUNCER_MAX, MESSAGE_MAX, MESSAGES_MAX, SPONSOR_MAX, SPONSORS_MAX, hasContent, sponsorFile, type ShowContent } from '../shared/show';

// The Broadcast card's draft. Everything but the start time is remembered in this browser for the next game.
export const BROADCAST_KEY = 'branham-setup-broadcast-v1';

export interface SponsorDraft {
	name: string;
	logo: Uint8Array | null;
}

export interface BroadcastDraft {
	announcer: string;
	start: string; // hh:mm, or blank for no countdown
	messages: string; // one per line, as typed
	sponsors: SponsorDraft[];
}

export const emptyBroadcast = (): BroadcastDraft => ({ announcer: '', start: '', messages: '', sponsors: [] });

export const messageLines = (text: string): string[] => text.split('\n').map((l) => l.trim()).filter(Boolean);

// the problems a person can fix in the card, in their words; blank when there are none
export function messageProblem(text: string): string {
	const lines = messageLines(text);
	if (lines.length > MESSAGES_MAX) return `Keep it to ${MESSAGES_MAX} messages. This has ${lines.length}.`;
	const long = lines.findIndex((l) => l.length > MESSAGE_MAX);
	return long < 0 ? '' : `Message ${long + 1} is longer than ${MESSAGE_MAX} characters.`;
}

// the date and hh:mm on this computer's clock, in ms since 1970; null when either is blank or bad
export function startTime(date: string, time: string): number | null {
	const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
	const t = /^(\d{2}):(\d{2})$/.exec(time);
	if (!d || !t) return null;
	const at = new Date(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]).getTime();
	return Number.isNaN(at) ? null : at;
}

const named = (b: BroadcastDraft): SponsorDraft[] => b.sponsors.filter((s) => s.name.trim() || s.logo).slice(0, SPONSORS_MAX);

// the pack's show part, or undefined when the card is empty; sponsor logos go at sponsors/N.png in list order
export function toShow(b: BroadcastDraft, date: string): ShowContent | undefined {
	const show: ShowContent = {
		announcer: b.announcer.trim(),
		startAt: startTime(date, b.start),
		messages: messageLines(b.messages),
		sponsors: named(b).map((s, i) => ({ name: s.name.trim(), logo: s.logo ? sponsorFile(i) : null })),
	};
	return hasContent(show) ? show : undefined;
}

export const sponsorLogos = (b: BroadcastDraft): (Uint8Array | null)[] => named(b).map((s) => s.logo);

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');

function toBytes(url: unknown): Uint8Array | null {
	if (typeof url !== 'string' || !url.startsWith(PNG_DATA)) return null;
	try {
		return dataUrlToBytes(url);
	} catch {
		return null;
	}
}

function toSponsor(raw: unknown): SponsorDraft | null {
	if (typeof raw !== 'object' || raw === null) return null;
	const { name, logo } = raw as { name?: unknown; logo?: unknown };
	const s = { name: text(name, SPONSOR_MAX), logo: toBytes(logo) };
	return s.name || s.logo ? s : null;
}

export function rememberedBroadcast(store: Store | null = defaultStore()): BroadcastDraft {
	try {
		const raw: unknown = JSON.parse(store?.getItem(BROADCAST_KEY) ?? 'null');
		if (typeof raw !== 'object' || raw === null) return emptyBroadcast();
		const r = raw as { announcer?: unknown; messages?: unknown; sponsors?: unknown };
		const sponsors = Array.isArray(r.sponsors) ? r.sponsors.map(toSponsor).filter((s): s is SponsorDraft => s !== null).slice(0, SPONSORS_MAX) : [];
		return { announcer: text(r.announcer, ANNOUNCER_MAX), start: '', messages: text(r.messages, MESSAGES_MAX * (MESSAGE_MAX + 1)), sponsors };
	} catch {
		return emptyBroadcast();
	}
}

// false when the browser would not store it
export function rememberBroadcast(b: BroadcastDraft, store: Store | null = defaultStore()): boolean {
	if (!store) return false;
	const sponsors = named(b).map((s) => ({ name: s.name.trim(), logo: s.logo ? bytesToDataUrl(s.logo) : null }));
	try {
		store.setItem(BROADCAST_KEY, JSON.stringify({ announcer: b.announcer.trim(), messages: b.messages, sponsors }));
		return true;
	} catch {
		return false;
	}
}
