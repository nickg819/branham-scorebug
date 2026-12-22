import { isObj } from './packcheck';
import { BRANHAM_ROSTERS } from './rosters';
import type { ShowState } from './show';
import type { Sport } from './types';

// season stats for Branham's players: what a pasted table can hold, the topics a graphic can cover, and the
// two graphics (a half-screen panel, and a line above the bug)
export const STAT_FORMS = ['panel', 'line'] as const;
export type StatForm = typeof STAT_FORMS[number];
export const STAT_HOLD_MS: Record<StatForm, number> = { panel: 12_000, line: 8000 };

export const PLAYER_ID_MAX = 48;
export const TOPIC_MAX = 20;
export const STAT_NAME_MAX = 40;
export const STAT_ROWS_MAX = 60;

// one player's line; num is text because 0 and 00 are different players, and '' when the table has no numbers
export interface StatRow {
	num: string;
	name: string;
	values: Record<string, number>;
}

export interface StatCard {
	form: StatForm;
	player: string;
	topic: string;
	until: number;
}

type Format = 'whole' | 'average' | 'percent' | 'hitting';

// from: the two totals the number can be worked out from, when a table has them
interface StatDef {
	label: string;
	columns: readonly string[]; // headings a table may use, in small letters
	format?: Format;
	from?: readonly [string, string];
}

// core stats make a topic worth showing; extra ones only fill it out. rank is the stat the team is ranked by
export interface Topic {
	id: string;
	button: string;
	title: string;
	core: readonly string[];
	extra: readonly string[];
	rank: readonly [string, string];
}

interface SportStats {
	stats: Record<string, StatDef>;
	topics: readonly Topic[];
}

const avg = (label: string, total: string, games: string, ...columns: string[]): StatDef => ({ label, columns, format: 'average', from: [total, games] });
const pct = (label: string, made: string, tried: string, ...columns: string[]): StatDef => ({ label, columns, format: 'percent', from: [made, tried] });
const sum = (label: string, ...columns: string[]): StatDef => ({ label, columns });

const GAMES = sum('GAMES', 'gp', 'g', 'games', 'games played');

const BASKETBALL: SportStats = {
	stats: {
		gp: GAMES,
		pts: sum('POINTS', 'pts', 'points'), ppg: avg('POINTS PER GAME', 'pts', 'gp', 'ppg', 'points per game'),
		fgm: sum('FIELD GOALS MADE', 'fgm'), fga: sum('FIELD GOAL TRIES', 'fga'), fgp: pct('FIELD GOALS', 'fgm', 'fga', 'fg%'),
		tpm: sum('3-POINTERS MADE', '3pm', '3fgm'), tpa: sum('3-POINT TRIES', '3pa', '3fga'), tpp: pct('3-POINTERS', 'tpm', 'tpa', '3p%', '3fg%'),
		ftm: sum('FREE THROWS MADE', 'ftm'), fta: sum('FREE THROW TRIES', 'fta'), ftp: pct('FREE THROWS', 'ftm', 'fta', 'ft%'),
		reb: sum('REBOUNDS', 'reb', 'rebounds', 'treb'), rpg: avg('REBOUNDS PER GAME', 'reb', 'gp', 'rpg'),
		oreb: sum('OFFENSIVE REBOUNDS', 'oreb'), dreb: sum('DEFENSIVE REBOUNDS', 'dreb'),
		ast: sum('ASSISTS', 'ast', 'assists'), apg: avg('ASSISTS PER GAME', 'ast', 'gp', 'apg'),
		stl: sum('STEALS', 'stl', 'steals'), blk: sum('BLOCKS', 'blk', 'blocks'),
	},
	topics: [
		{ id: 'scoring', button: 'Scoring', title: 'SCORING', core: ['ppg', 'pts'], extra: ['gp'], rank: ['pts', 'POINTS'] },
		{ id: 'shooting', button: 'Shooting', title: 'SHOOTING', core: ['fgp', 'tpp', 'tpm'], extra: [], rank: ['fgm', 'FIELD GOALS MADE'] },
		{ id: 'freethrows', button: 'Free throws', title: 'FREE THROWS', core: ['ftp', 'ftm'], extra: ['fta'], rank: ['ftm', 'FREE THROWS MADE'] },
		{ id: 'rebounds', button: 'Rebounds', title: 'REBOUNDING', core: ['rpg', 'reb', 'oreb'], extra: [], rank: ['reb', 'REBOUNDS'] },
		{ id: 'assists', button: 'Assists', title: 'PASSING', core: ['apg', 'ast'], extra: ['gp'], rank: ['ast', 'ASSISTS'] },
		{ id: 'defense', button: 'Defense', title: 'DEFENSE', core: ['stl', 'blk', 'dreb'], extra: [], rank: ['stl', 'STEALS'] },
	],
};

const SOCCER: SportStats = {
	stats: {
		gp: sum('GAMES', 'gp', 'games', 'games played'), // a soccer table's G is goals
		goals: sum('GOALS', 'goals', 'gls', 'g'), gpg: avg('GOALS PER GAME', 'goals', 'gp', 'g/g'),
		ast: sum('ASSISTS', 'asst', 'ast', 'assists', 'a'), pts: sum('POINTS', 'pts', 'points'),
		stl: sum('STEALS', 'stls', 'stl', 'steals'),
		saves: sum('SAVES', 'saves', 'sv'), spg: avg('SAVES PER GAME', 'saves', 'gp'),
		gaa: { label: 'GOALS ALLOWED PER GAME', columns: ['gaa'], format: 'average' },
	},
	topics: [
		{ id: 'scoring', button: 'Scoring', title: 'SCORING', core: ['goals', 'ast', 'pts'], extra: ['gp'], rank: ['goals', 'GOALS'] },
		{ id: 'assists', button: 'Assists', title: 'PASSING', core: ['ast'], extra: ['gp'], rank: ['ast', 'ASSISTS'] },
		{ id: 'defense', button: 'Defense', title: 'DEFENSE', core: ['stl'], extra: ['gp'], rank: ['stl', 'STEALS'] },
		{ id: 'keeper', button: 'Goalkeeping', title: 'GOALKEEPING', core: ['saves', 'spg'], extra: ['gaa', 'gp'], rank: ['saves', 'SAVES'] },
	],
};

const VOLLEYBALL: SportStats = {
	stats: {
		sp: sum('SETS PLAYED', 'sp', 'sets', 'sets played'),
		kills: sum('KILLS', 'k', 'kills'), kps: avg('KILLS PER SET', 'kills', 'sp', 'k/s'),
		hit: { label: 'HITTING', columns: ['hit %', 'hit%', 'hitting %'], format: 'hitting' },
		aces: sum('ACES', 'a', 'aces', 'sa/ace'), aps: avg('ACES PER SET', 'aces', 'sp', 'a/s'),
		blk: sum('BLOCKS', 'tot blks', 'blk', 'blocks', 'tb'), solo: sum('SOLO BLOCKS', 'bs'), bps: avg('BLOCKS PER SET', 'blk', 'sp', 'b/s'),
		digs: sum('DIGS', 'd', 'digs'), dps: avg('DIGS PER SET', 'digs', 'sp', 'd/s'),
		ast: sum('ASSISTS', 'ast', 'assists'), asp: avg('ASSISTS PER SET', 'ast', 'sp', 'ast/s'),
		rec: sum('SERVES RECEIVED', 'r', 'rec'), rps: avg('RECEIVED PER SET', 'rec', 'sp', 'r/s'),
	},
	topics: [
		{ id: 'attack', button: 'Attack', title: 'ATTACK', core: ['kills', 'kps'], extra: ['hit', 'sp'], rank: ['kills', 'KILLS'] },
		{ id: 'serving', button: 'Serving', title: 'SERVING', core: ['aces', 'aps'], extra: ['sp'], rank: ['aces', 'ACES'] },
		{ id: 'blocks', button: 'Blocks', title: 'BLOCKING', core: ['blk', 'solo', 'bps'], extra: [], rank: ['blk', 'BLOCKS'] },
		{ id: 'digs', button: 'Digs', title: 'DEFENSE', core: ['digs', 'dps'], extra: ['sp'], rank: ['digs', 'DIGS'] },
		{ id: 'assists', button: 'Assists', title: 'PASSING', core: ['ast', 'asp'], extra: ['sp'], rank: ['ast', 'ASSISTS'] },
		{ id: 'receive', button: 'Serve receive', title: 'SERVE RECEIVE', core: ['rec', 'rps'], extra: ['sp'], rank: ['rec', 'SERVES RECEIVED'] },
	],
};

export const SPORT_STATS: Partial<Record<Sport, SportStats>> = { basketball: BASKETBALL, soccer: SOCCER, volleyball: VOLLEYBALL };
export const topicsOf = (sport: Sport): readonly Topic[] => SPORT_STATS[sport]?.topics ?? [];

// ---------- players ----------

const letters = (s: string): string => s.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');
const lastName = (name: string): string => letters(name.trim().split(/\s+/).slice(1).join('') || name);
const initial = (name: string): string => letters(name).charAt(0);

const oneWord = (name: string): boolean => !/\s/.test(name.trim());

// a table may say "K. Tanger" where the roster says "Keegan Tanger"; a different number is a different player.
// A last name alone counts only with the same number
export function samePlayer(a: { num: string; name: string }, b: { num: string; name: string }): boolean {
	if (a.num && b.num && a.num !== b.num) return false;
	if (oneWord(a.name) || oneWord(b.name)) return a.num !== '' && a.num === b.num && lastName(a.name) === lastName(b.name);
	return lastName(a.name) === lastName(b.name) && initial(a.name) === initial(b.name);
}

export interface StatPlayer {
	id: string;
	num: string;
	name: string;
	row: StatRow | null;
}

const idOf = (p: { num: string; name: string }): string => `${p.num} ${lastName(p.name)} ${initial(p.name)}`.slice(0, PLAYER_ID_MAX);
const byNumber = (a: StatPlayer, b: StatPlayer): number => (Number(a.num || 999) - Number(b.num || 999)) || b.num.length - a.num.length;

// Branham's roster where the bug has one, plus anyone else in the pasted stats
export function statPlayers(show: ShowState, sport: Sport): StatPlayer[] {
	const rows = show.stats[sport]?.rows ?? [];
	const roster = BRANHAM_ROSTERS[sport] ?? [];
	const listed = roster.map((p) => ({ id: idOf(p), num: p.num, name: p.name, row: rows.find((r) => samePlayer(r, p)) ?? null }));
	const others = rows.filter((r) => !roster.some((p) => samePlayer(r, p))).map((r) => ({ id: idOf(r), num: r.num, name: r.name, row: r }));
	return [...listed, ...others].sort(byNumber);
}

// ---------- numbers ----------

function valueOf(row: StatRow, key: string, defs: Record<string, StatDef>): number {
	const from = defs[key]?.from;
	if (from) {
		const [top, bottom] = from.map((k) => row.values[k] ?? 0);
		if (top > 0 && bottom > 0) return (top / bottom) * (defs[key].format === 'percent' ? 100 : 1);
	}
	return row.values[key] ?? 0;
}

function shown(n: number, format: Format = 'whole'): string {
	switch (format) {
		case 'average': return n.toFixed(1);
		case 'percent': return `${Math.round(n)}%`;
		case 'hitting': return n.toFixed(3).replace(/^0/, '');
		case 'whole': return String(Math.round(n));
	}
}

export interface StatView {
	num: string;
	name: string;
	title: string;
	stats: { value: string; label: string }[];
	foot: string; // the player's place on the team, or ''
}

const PLACE = ['', '', 'SECOND', 'THIRD'];

function place(row: StatRow, rows: readonly StatRow[], [key, words]: Topic['rank']): string {
	const mine = row.values[key] ?? 0;
	const others = rows.filter((r) => r !== row).map((r) => r.values[key] ?? 0);
	if (mine <= 0 || !others.some((n) => n > 0)) return '';
	const rank = 1 + others.filter((n) => n > mine).length;
	const tied = others.includes(mine);
	if (rank === 1) return tied ? `TIED FOR THE TEAM LEAD IN ${words}` : `LEADS THE TEAM IN ${words}`;
	return rank <= 3 && !tied ? `${PLACE[rank]} ON THE TEAM IN ${words}` : '';
}

// what a graphic says, or null when the player has nothing to show in that topic. A 0 counts as nothing: a table
// has 0 both for a player who has none and for a stat nobody kept, and neither belongs on the air
export function statView(show: ShowState, sport: Sport, player: string, topicId: string): StatView | null {
	const defs = SPORT_STATS[sport]?.stats;
	const topic = topicsOf(sport).find((t) => t.id === topicId);
	const p = statPlayers(show, sport).find((x) => x.id === player);
	if (!defs || !topic || !p?.row) return null;
	const { row } = p;
	const has = (key: string): boolean => valueOf(row, key, defs) > 0;
	const core = topic.core.filter(has);
	if (core.length === 0) return null;
	const stats = [...core, ...topic.extra.filter(has)].slice(0, 3)
		.map((key) => ({ value: shown(valueOf(row, key, defs), defs[key].format), label: defs[key].label }));
	return { num: p.num, name: p.name, title: `SEASON ${topic.title}`, stats, foot: place(row, show.stats[sport]?.rows ?? [], topic.rank) };
}

export const topicsWithStats = (show: ShowState, sport: Sport, player: string): string[] =>
	topicsOf(sport).filter((t) => statView(show, sport, player, t.id)).map((t) => t.id);

// ---------- actions ----------

// the same graphic again takes it down; one with nothing to show never goes up
export function showStat(s: ShowState, sport: Sport, a: Omit<StatCard, 'until'>, now: number): ShowState {
	const { form, player, topic } = a;
	if (s.stat && s.stat.form === form && s.stat.player === player && s.stat.topic === topic) return { ...s, stat: null };
	if (!statView(s, sport, player, topic)) return s;
	return { ...s, stat: { form, player, topic, until: now + STAT_HOLD_MS[form] }, lower: form === 'line' ? null : s.lower };
}

// a second table (say, goalkeeping after scoring) adds to the players already there
export function mergeRows(old: readonly StatRow[], added: readonly StatRow[]): StatRow[] {
	const rows = [...old];
	for (const r of added) {
		const i = rows.findIndex((x) => samePlayer(x, r));
		if (i < 0) rows.push(r);
		else rows[i] = { num: rows[i].num || r.num, name: rows[i].name.length >= r.name.length ? rows[i].name : r.name, values: { ...rows[i].values, ...r.values } };
	}
	return rows;
}

export function saveStats(s: ShowState, sport: Sport, rows: readonly StatRow[], now: number): ShowState {
	const merged = mergeRows(s.stats[sport]?.rows ?? [], rows).slice(0, STAT_ROWS_MAX);
	return { ...s, stat: null, stats: { ...s.stats, [sport]: { updated: now, rows: merged } } };
}

export function clearStats(s: ShowState, sport: Sport): ShowState {
	if (!s.stats[sport]) return s;
	const { [sport]: _gone, ...stats } = s.stats;
	return { ...s, stat: null, stats };
}

// ---------- untrusted input ----------

function parseRow(raw: unknown, defs: Record<string, StatDef>): StatRow | null {
	if (!isObj(raw) || typeof raw.num !== 'string' || !/^\d{0,3}$/.test(raw.num)) return null;
	if (typeof raw.name !== 'string' || !letters(raw.name) || raw.name.length > STAT_NAME_MAX || !isObj(raw.values)) return null;
	const values = Object.entries(raw.values);
	if (!values.every(([k, v]) => Object.hasOwn(defs, k) && typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 100_000)) return null;
	return { num: raw.num, name: raw.name, values: Object.fromEntries(values) as Record<string, number> };
}

export function parseRows(raw: unknown, sport: Sport): StatRow[] | null {
	const defs = SPORT_STATS[sport]?.stats;
	if (!defs || !Array.isArray(raw) || raw.length === 0 || raw.length > STAT_ROWS_MAX) return null;
	const rows = raw.map((r) => parseRow(r, defs));
	return rows.every((r) => r !== null) ? rows : null;
}
