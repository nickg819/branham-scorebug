import { isObj } from './packcheck';
import type { Obj } from './parse';
import type { StatCard, StatRow } from './stats';
import type { Sport } from './types';

// broadcast graphics shown over the game in every sport: full-screen slates and lower thirds
export const SLATES = ['starting', 'halftime', 'final', 'technical', 'weather'] as const;
export const LOWERS = ['announcer', 'message', 'sponsor'] as const;
export type SlateKind = typeof SLATES[number];
export type LowerKind = typeof LOWERS[number];

export const ANNOUNCER_MAX = 40;
export const MESSAGE_MAX = 60;
export const MESSAGES_MAX = 12;
export const SPONSOR_MAX = 30;
export const SPONSORS_MAX = 6;
export const LOWER_HOLD_MS = 8000;
export const AUTO_CARD_MS = 5000; // from the point that ends a set to its card, so the winner's message plays first

export type SponsorFile = `sponsors/${number}.png`;
export const sponsorFile = (i: number): SponsorFile => `sponsors/${i + 1}.png`;
export const SPONSOR_FILES: readonly SponsorFile[] = Array.from({ length: SPONSORS_MAX }, (_, i) => sponsorFile(i));

// logo is a path inside the pack in a pack, a hub URL in the game state
export interface Sponsor {
	name: string;
	logo: string | null;
}

// startAt is when coverage begins, in ms since 1970, or null for no countdown
export interface ShowContent {
	announcer: string;
	startAt: number | null;
	messages: string[];
	sponsors: Sponsor[];
}

export interface LowerThird {
	kind: LowerKind;
	index: number;
	until: number;
}

// a team's season stats as last pasted in the control panel; updated is in ms since 1970
export interface StatBook {
	updated: number;
	rows: StatRow[];
}

// a card on its way up by itself
export interface DueCard {
	kind: SlateKind;
	at: number;
}

// next holds the message and sponsor the next press shows; stat is the player graphic on screen.
// autoCards lets a sport bring its break and final cards up by itself (volleyball);
// winter puts falling snow and frosted logos on the bug
export interface ShowState {
	slate: SlateKind | null;
	lower: LowerThird | null;
	next: { message: number; sponsor: number };
	content: ShowContent;
	stat: StatCard | null;
	stats: Partial<Record<Sport, StatBook>>;
	autoCards: boolean;
	due: DueCard | null;
	winter: boolean;
}

export const EMPTY_CONTENT: ShowContent = { announcer: '', startAt: null, messages: [], sponsors: [] };

export const freshShow = (content: ShowContent = EMPTY_CONTENT): ShowState =>
	({ slate: null, lower: null, next: { message: 0, sponsor: 0 }, content, stat: null, stats: {}, autoCards: true, due: null, winter: false });

const BREAK_TITLE: Partial<Record<Sport, string>> = { volleyball: 'BETWEEN SETS', baseball: 'BREAK' };

export function slateTitle(kind: SlateKind, sport: Sport): string {
	switch (kind) {
		case 'starting': return 'STARTING SOON';
		case 'halftime': return BREAK_TITLE[sport] ?? 'HALFTIME';
		case 'final': return 'FINAL';
		case 'technical': return 'TECHNICAL DIFFICULTIES';
		case 'weather': return 'WEATHER DELAY';
	}
}

// how many items a lower third kind can show
export function itemCount(c: ShowContent, kind: LowerKind): number {
	if (kind === 'announcer') return c.announcer ? 1 : 0;
	return kind === 'message' ? c.messages.length : c.sponsors.length;
}

const wrap = (i: number, n: number): number => (n === 0 ? 0 : ((i % n) + n) % n);

// the same slate again takes it down; a press also calls off a card on its way
export const toggleSlate = (s: ShowState, kind: SlateKind): ShowState => ({ ...s, slate: s.slate === kind ? null : kind, due: null });

// play stopped (a kind) or started again (null): the break or final card on screen goes down, and the new one comes up
// after AUTO_CARD_MS. Other cards are left alone
export function cueCard(s: ShowState, kind: 'halftime' | 'final' | null, now: number): ShowState {
	if (!s.autoCards) return s;
	const slate = s.slate === 'halftime' || s.slate === 'final' ? null : s.slate;
	const due = kind && { kind, at: now + AUTO_CARD_MS };
	return slate === s.slate && due === s.due ? s : { ...s, slate, due };
}

export const setAutoCards = (s: ShowState, on: boolean): ShowState => (s.autoCards === on ? s : { ...s, autoCards: on, due: null });

export const setWinter = (s: ShowState, on: boolean): ShowState => (s.winter === on ? s : { ...s, winter: on });

// the announcer toggles; a message or sponsor shows the next one in the list, and the one after is next
export function showLower(s: ShowState, kind: LowerKind, now: number): ShowState {
	if (itemCount(s.content, kind) === 0) return s;
	if (kind === 'announcer') return { ...s, lower: s.lower?.kind === 'announcer' ? null : { kind, index: 0, until: now + LOWER_HOLD_MS } };
	const n = itemCount(s.content, kind);
	const index = wrap(s.next[kind], n);
	return { ...s, lower: { kind, index, until: now + LOWER_HOLD_MS }, next: { ...s.next, [kind]: wrap(index + 1, n) } };
}

export function skipMessage(s: ShowState): ShowState {
	const n = s.content.messages.length;
	return n < 2 ? s : { ...s, next: { ...s.next, message: wrap(s.next.message + 1, n) } };
}

const withMessages = (s: ShowState, messages: string[]): ShowState => ({ ...s, content: { ...s.content, messages } });

// a message typed during the game joins the list (the same text reuses its place); `now` shows it right away.
// A full list takes no new text.
export function addMessage(s: ShowState, text: string, show: boolean, now: number): ShowState {
	const t = text.trim();
	const known = s.content.messages.indexOf(t);
	if (!t || t.length > MESSAGE_MAX || (known < 0 && s.content.messages.length >= MESSAGES_MAX)) return s;
	const next = known < 0 ? withMessages(s, [...s.content.messages, t]) : s;
	if (!show) return next;
	const index = known < 0 ? s.content.messages.length : known;
	return { ...next, lower: { kind: 'message', index, until: now + LOWER_HOLD_MS } };
}

// later messages move up one; a lower third showing the removed message comes down
export function removeMessage(s: ShowState, index: number): ShowState {
	const all = s.content.messages;
	if (index < 0 || index >= all.length) return s;
	const messages = all.filter((_, i) => i !== index);
	const shift = (i: number): number => (i > index ? i - 1 : i);
	const lower = s.lower?.kind !== 'message' ? s.lower : s.lower.index === index ? null : { ...s.lower, index: shift(s.lower.index) };
	return { ...withMessages(s, messages), lower, next: { ...s.next, message: wrap(shift(s.next.message), messages.length) } };
}

// the announcer's name can change during the game; a blank name takes their lower third down
export function setAnnouncer(s: ShowState, name: string): ShowState {
	const announcer = name.trim();
	if (announcer.length > ANNOUNCER_MAX || announcer === s.content.announcer) return s;
	const lower = !announcer && s.lower?.kind === 'announcer' ? null : s.lower;
	return { ...s, content: { ...s.content, announcer }, lower };
}

export const clearShow = (s: ShowState): ShowState => (s.slate === null && s.lower === null && s.stat === null && s.due === null ? s : quietShow(s));

// returns the same object when nothing expires
export function expireShow(s: ShowState, now: number): ShowState {
	const lower = s.lower && s.lower.until <= now ? null : s.lower;
	const stat = s.stat && s.stat.until <= now ? null : s.stat;
	const up = s.due && s.due.at <= now ? s.due.kind : null;
	if (!up) return lower === s.lower && stat === s.stat ? s : { ...s, lower, stat };
	return { ...s, lower, stat, due: null, slate: s.slate ?? up }; // a card already up, such as Technical, stays
}

// the stat line and a lower third share one place, so a new lower third takes the stat line down
export const dropStatLine = (prev: ShowState, next: ShowState): ShowState =>
	(next.lower && next.lower !== prev.lower && next.stat?.form === 'line' ? { ...next, stat: null } : next);

// a reset or a restored game keeps the content and the place in each list, with nothing on screen
export const quietShow = (s: ShowState): ShowState => ({ ...s, slate: null, lower: null, stat: null, due: null });

// a new game pack brings its own content; season stats and the switches stay
export const newGameShow = (prev: ShowState, fresh: ShowState): ShowState => ({ ...quietShow(prev), content: fresh.content, next: fresh.next });

// a state saved before 1.7 has no stats, one before 1.8 no automatic cards, and one before 1.11 no winter theme
export const restoreShow = (s: ShowState | undefined): ShowState => ({ ...freshShow(), ...s, lower: null, stat: null, due: null });

function checkLine(v: unknown, path: string, max: number, errors: string[]): string {
	if (v === undefined || v === null) return '';
	const t = typeof v === 'string' ? v.trim() : null;
	if (t === null) errors.push(`${path} must be text`);
	else if (t.length > max) errors.push(`${path} is ${max} characters at most`);
	return t && t.length <= max ? t : '';
}

function checkList<T>(v: unknown, path: string, max: number, errors: string[], item: (x: unknown, p: string, i: number) => T): T[] {
	if (v === undefined) return [];
	if (!Array.isArray(v)) { errors.push(`${path} must be a list`); return []; }
	if (v.length > max) errors.push(`${path} has ${max} at most`);
	return v.slice(0, max).map((x, i) => item(x, `${path}[${i}]`, i));
}

function checkSponsor(raw: unknown, path: string, index: number, errors: string[]): Sponsor {
	const o: Obj = isObj(raw) ? raw : {};
	if (!isObj(raw)) errors.push(`${path} must be an object`);
	const name = checkLine(o.name, `${path}.name`, SPONSOR_MAX, errors);
	const ok = o.logo == null || o.logo === sponsorFile(index);
	if (!ok) errors.push(`${path}.logo must be ${sponsorFile(index)} or null`);
	const logo = ok && o.logo ? sponsorFile(index) : null;
	if (!name && !logo) errors.push(`${path} needs a name or a logo`);
	return { name, logo };
}

function checkStart(v: unknown, errors: string[]): number | null {
	if (v === undefined || v === null) return null;
	if (typeof v === 'number' && Number.isInteger(v) && v > 0) return v;
	errors.push('show.startAt must be a time or null');
	return null;
}

// the optional show part of a game pack; a pack without one has no broadcast content
export function checkShow(raw: unknown, errors: string[]): ShowContent {
	if (!isObj(raw)) { errors.push('show must be an object'); return { ...EMPTY_CONTENT }; }
	return {
		announcer: checkLine(raw.announcer, 'show.announcer', ANNOUNCER_MAX, errors),
		startAt: checkStart(raw.startAt, errors),
		messages: checkList(raw.messages, 'show.messages', MESSAGES_MAX, errors, (x, p) => checkLine(x, p, MESSAGE_MAX, errors)).filter(Boolean),
		sponsors: checkList(raw.sponsors, 'show.sponsors', SPONSORS_MAX, errors, (x, p, i) => checkSponsor(x, p, i, errors)),
	};
}

export const hasContent = (c: ShowContent): boolean => Boolean(c.announcer || c.startAt || c.messages.length || c.sponsors.length);
