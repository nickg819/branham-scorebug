import { slateTitle, type LowerThird, type ShowContent, type SlateKind } from '../../shared/show';
import { statView, type StatCard, type StatView } from '../../shared/stats';
import type { GameState, Team, TeamInfo } from '../../shared/types';
import { h } from '../control/dom';
import { logoEl } from '../bug/markup';
import { finishedSets, headline, headlineUnit, type SetScore } from './score';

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

function setRow(s: GameState, team: Team, sets: SetScore[], version: string): HTMLElement {
	const t = s.teams[team];
	const ahead = headline(s, team) > headline(s, team === 'home' ? 'away' : 'home');
	return h('div', ahead ? 'st-row ahead' : 'st-row', h('div', 'st-logo', logoEl(t, version)), h('div', 'st-name', t.name),
		h('div', 'st-won num', String(headline(s, team))),
		...sets.map((x) => h('div', x.winner === team ? 'st-pts num won' : 'st-pts num', String(x.points[team]))));
}

// a row for each team: sets won, then its points in every finished set
function setTable(s: GameState, sets: SetScore[], version: string): HTMLElement {
	const heads = h('div', 'st-row st-heads', h('div', ''), h('div', ''), h('div', '', 'SETS'), ...sets.map((x) => h('div', '', `SET ${x.set}`)));
	const table = h('div', 'st-table', heads, ...ORDER.map((t) => setRow(s, t, sets, version)));
	table.style.setProperty('--sets', String(sets.length));
	return table;
}

function middleOf(kind: SlateKind, s: GameState, version: string): HTMLElement {
	if (kind === 'technical' || kind === 'weather') return h('div', 'sl-solo', h('div', 'sl-logo', logoEl(s.teams.home, version)));
	const sets = kind === 'starting' ? [] : finishedSets(s);
	return sets.length ? setTable(s, sets, version) : matchup(s, version, kind !== 'starting');
}

// the full-screen card; the countdown line is filled in by the layer's tick
export function slateEl(kind: SlateKind, s: GameState, version: string): HTMLElement {
	const title = h('div', 'sl-title', slateTitle(kind, s.sport));
	const sub = h('div', 'sl-sub', SUBTITLE[kind] ?? '');
	const card = h('div', 'sl-card', title, middleOf(kind, s, version), sub);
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

// ---------- a player's season stats ----------

export const statOnAir = (s: GameState): StatView | null =>
	(s.show.stat ? statView(s.show, s.sport, s.show.stat.player, s.show.stat.topic) : null);

const who = (v: StatView): string => (v.num ? `#${v.num} ${v.name}` : v.name).toUpperCase();

// the logo and jersey number stand where a photo would; beside them the name, up to three numbers stacked, and
// the player's place on the team
function statPanel(v: StatView, home: TeamInfo, version: string): HTMLElement {
	const [first, ...rest] = v.name.toUpperCase().split(' ');
	const name = h('div', 'ps-name', ...(rest.length ? [h('span', 'ps-first', first)] : []), h('b', '', rest.join(' ') || first));
	const art = h('div', 'ps-art', h('div', 'ps-logo', logoEl(home, version)), ...(v.num ? [h('div', 'ps-num num', v.num)] : []));
	const stats = v.stats.map((x) => h('div', 'ps-stat', h('div', 'ps-value num', x.value), h('div', 'ps-label', x.label)));
	const body = h('div', 'ps-body', h('div', 'ps-bar', name), h('div', 'ps-title', v.title), h('div', 'ps-stats', ...stats),
		...(v.foot ? [h('div', 'ps-foot', v.foot)] : []));
	return h('div', 'ps-panel', art, body);
}

// the first two numbers, in the same bar as a lower third
function statLine(v: StatView, home: TeamInfo, version: string): HTMLElement {
	const main = v.stats.slice(0, 2).map((x) => `${x.value} ${x.label}`).join(' \u00b7 ');
	const text = h('div', 'lt-text', h('div', 'lt-label', `${who(v)} \u00b7 ${v.title}`), h('div', 'lt-main', main));
	return h('div', 'lt-box', h('div', 'lt-chip', logoEl(home, version)), text);
}

export const statEl = (form: StatCard['form'], v: StatView, home: TeamInfo, version: string): HTMLElement =>
	(form === 'panel' ? statPanel(v, home, version) : statLine(v, home, version));

export const statKey = (s: GameState): string => JSON.stringify([s.show.stat, statOnAir(s), s.teams.home]);

// what decides whether the drawing is out of date
export const slateKey = (kind: SlateKind, s: GameState): string =>
	JSON.stringify([kind, s.sport, s.teams.home, s.teams.away, headline(s, 'home'), headline(s, 'away'), finishedSets(s)]);

export const lowerKey = (l: LowerThird, c: ShowContent, s: GameState): string =>
	JSON.stringify([l.kind, l.index, l.until, lowerText(l, c, s)]);
