import { slateTitle, type LowerThird, type ShowContent, type SlateKind } from '../../shared/show';
import type { GameState, Team, TeamInfo } from '../../shared/types';
import { h } from '../control/dom';
import { logoEl } from '../bug/markup';
import { headline, headlineUnit } from './score';

const SUBTITLE: Partial<Record<SlateKind, string>> = {
	halftime: 'BACK AFTER THE BREAK',
	final: 'THANKS FOR WATCHING',
	technical: 'WE’LL BE RIGHT BACK',
	weather: 'PLAY IS STOPPED. STAY WITH US.',
};

const ORDER: readonly Team[] = ['away', 'home']; // Branham on the right, as in the large design

function teamBlock(t: TeamInfo, version: string, score: number | null): HTMLElement {
	const logo = h('div', 'sl-logo', logoEl(t, version));
	const name = h('div', 'sl-name', t.name);
	return h('div', 'sl-team', logo, name, ...(score === null ? [] : [h('div', 'sl-score num', String(score))]));
}

// both teams side by side, with scores when the slate is about the score
function matchup(s: GameState, version: string, scored: boolean): HTMLElement {
	const [left, right] = ORDER.map((t) => teamBlock(s.teams[t], version, scored ? headline(s, t) : null));
	const unit = scored ? headlineUnit(s) : '';
	return h('div', 'sl-match', left, h('div', 'sl-mid', scored ? unit : 'VS'), right);
}

// the full-screen card; the countdown line is filled in by the layer's tick
export function slateEl(kind: SlateKind, s: GameState, version: string): HTMLElement {
	const title = h('div', 'sl-title', slateTitle(kind, s.sport));
	const middle = kind === 'technical' || kind === 'weather'
		? h('div', 'sl-solo', h('div', 'sl-logo', logoEl(s.teams.home, version)))
		: matchup(s, version, kind !== 'starting');
	const sub = h('div', 'sl-sub', SUBTITLE[kind] ?? '');
	const card = h('div', 'sl-card', title, middle, sub);
	card.dataset.kind = kind;
	return card;
}

// picture is the sponsor's logo; without one the chip shows the home team's
interface LowerText {
	label: string;
	main: string;
	picture: string | null;
}

function lowerText(l: LowerThird, c: ShowContent, s: GameState): LowerText {
	const home = s.teams.home;
	if (l.kind === 'announcer') return { label: 'ON THE CALL', main: c.announcer, picture: null };
	if (l.kind === 'message') return { label: home.mascot ? `${home.name} ${home.mascot}` : home.name, main: c.messages[l.index] ?? '', picture: null };
	const sp = c.sponsors[l.index];
	return { label: 'THANK YOU TO OUR SPONSOR', main: sp?.name ?? '', picture: sp?.logo ?? null };
}

function chip(t: LowerText, home: TeamInfo, version: string): HTMLElement {
	if (!t.picture) return h('div', 'lt-chip', logoEl(home, version));
	return h('div', 'lt-chip sponsor', Object.assign(h('img', 'lt-sponsor'), { alt: '', src: t.picture }));
}

export function lowerEl(l: LowerThird, c: ShowContent, s: GameState, version: string): HTMLElement {
	const t = lowerText(l, c, s);
	const text = h('div', 'lt-text', h('div', 'lt-label', t.label.toUpperCase()), ...(t.main ? [h('div', 'lt-main', t.main.toUpperCase())] : []));
	const el = h('div', 'lt-box', chip(t, s.teams.home, version), text);
	el.dataset.kind = l.kind;
	return el;
}

// what decides whether the drawing is out of date
export const slateKey = (kind: SlateKind, s: GameState): string =>
	JSON.stringify([kind, s.sport, s.teams.home, s.teams.away, headline(s, 'home'), headline(s, 'away')]);

export const lowerKey = (l: LowerThird, c: ShowContent, s: GameState): string =>
	JSON.stringify([l.kind, l.index, l.until, lowerText(l, c, s)]);
