import { PLAYERS_ON_FIELD } from '../constants';
import { other } from '../rules';
import type { Clock, Design, PeriodDef, SoccerRules, SoccerState, SoccerTeamState, Team, TeamInfo } from '../types';

const PK_BASE = 5;

export function soccerPeriods(r: SoccerRules): PeriodDef[] {
	const list: PeriodDef[] = [
		{ id: '1H', label: '1ST HALF', kind: 'play' },
		{ id: 'HT', label: 'HALFTIME', kind: 'halftime' },
		{ id: '2H', label: '2ND HALF', kind: 'play' },
		{ id: 'ER', label: 'END OF REG', kind: 'break' },
	];
	for (let k = 1; k <= r.otPeriods; k++) {
		if (k > 1) list.push({ id: `OTB${k}`, label: 'OT BREAK', kind: 'break' });
		list.push({ id: `OT${k}`, label: `OT ${k}`, kind: 'play', ot: k });
	}
	if (r.gameType === 'playoff') list.push({ id: 'PK', label: 'PKs', kind: 'pk' });
	list.push({ id: 'FT', label: 'FINAL', kind: 'final' });
	return list;
}

export function periodOf(s: SoccerState): PeriodDef {
	const list = soccerPeriods(s.rules);
	return list.find((p) => p.id === s.period) ?? list[0];
}

export const isTimed = (p: PeriodDef): boolean => p.kind === 'play' || p.kind === 'halftime';

function playMin(r: SoccerRules, p: PeriodDef): number {
	return p.ot ? r.otMin : r.halfMin;
}

export function periodMs(r: SoccerRules, p: PeriodDef): number {
	if (p.kind === 'play') return playMin(r, p) * 60000;
	return p.kind === 'halftime' ? r.htMin * 60000 : 0;
}

function freshTeam(): SoccerTeamState {
	return { score: 0, yellows: 0, reds: 0, pk: [] };
}

export function freshSoccerGame(r: SoccerRules, teams: Record<Team, TeamInfo>, design: Design): SoccerState {
	return {
		version: 1,
		sport: 'soccer',
		design,
		rules: r,
		teams,
		scores: { home: freshTeam(), away: freshTeam() },
		period: '1H',
		pkFirst: null,
		pending: { home: '', away: '' },
		clock: { remainingMs: r.halfMin * 60000, runningSince: null },
		visible: true,
		note: { text: '', team: 'none', until: null },
	};
}

// M:SS, rounding a part second up so 0:00 means time is up
export function fmtSoccerClock(ms: number): string {
	const s = Math.ceil(Math.max(0, ms) / 1000);
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// 'M:SS' or whole minutes -> ms; null if invalid
export function parseSoccerClock(text: string): number | null {
	const m = String(text).trim().match(/^(\d+)(?::(\d{1,2}))?$/);
	if (!m) return null;
	const sec = m[2] === undefined ? 0 : Number(m[2]);
	return sec > 59 ? null : (Number(m[1]) * 60 + sec) * 1000;
}

function remainingAt(c: Clock, now: number): number {
	return c.runningSince === null ? c.remainingMs : Math.max(0, c.remainingMs - (now - c.runningSince));
}

export function shownSoccerClock(c: Clock, now: number): string {
	return fmtSoccerClock(remainingAt(c, now));
}

// minutes played before a play period starts
function minutesBefore(r: SoccerRules, p: PeriodDef): number {
	if (p.ot) return 2 * r.halfMin + (p.ot - 1) * r.otMin;
	return p.id === '2H' ? r.halfMin : 0;
}

export function minuteAt(s: SoccerState, now: number): number | null {
	const p = periodOf(s);
	if (p.kind !== 'play') return null;
	const len = playMin(s.rules, p);
	const elapsed = Math.floor((len * 60000 - remainingAt(s.clock, now)) / 60000) + 1;
	return minutesBefore(s.rules, p) + Math.min(elapsed, len);
}

export function leader(s: SoccerState): Team | null {
	const { home, away } = s.scores;
	if (home.score !== away.score) return home.score > away.score ? 'home' : 'away';
	const [mh, ma] = [made(s, 'home'), made(s, 'away')];
	return mh === ma ? null : mh > ma ? 'home' : 'away';
}

export function nextPeriodId(s: SoccerState): string {
	const list = soccerPeriods(s.rules);
	const i = list.findIndex((p) => p.id === s.period);
	if (i < 0 || s.period === 'FT') return 'FT';
	if (s.period === '1H' || s.period === 'HT') return list[i + 1].id;
	if (s.period !== 'PK' && s.scores.home.score !== s.scores.away.score) return 'FT';
	return list[Math.min(i + 1, list.length - 1)].id;
}

export const made = (s: SoccerState, t: Team): number => s.scores[t].pk.filter((k) => k === 'make').length;

export function nextKicker(s: SoccerState): Team | null {
	const [h, a] = [s.scores.home.pk.length, s.scores.away.pk.length];
	if (!s.pkFirst || h + a === 0) return null;
	return h === a ? s.pkFirst : h < a ? 'home' : 'away';
}

export const pkSlots = (s: SoccerState): number => Math.max(PK_BASE, s.scores.home.pk.length, s.scores.away.pk.length);

export function pkWinner(s: SoccerState): Team | null {
	const kicks = (t: Team) => s.scores[t].pk.length;
	if (kicks('home') >= PK_BASE && kicks('away') >= PK_BASE) {
		if (kicks('home') !== kicks('away') || made(s, 'home') === made(s, 'away')) return null;
		return made(s, 'home') > made(s, 'away') ? 'home' : 'away';
	}
	const reach = (t: Team) => made(s, t) + Math.max(0, PK_BASE - kicks(t));
	for (const t of ['home', 'away'] as const) if (made(s, t) > reach(other(t))) return t;
	return null;
}

// either team may kick while the shootout is live, even when not up next
export const pkAllowed = (s: SoccerState, _t: Team): boolean => s.period === 'PK' && pkWinner(s) === null;

export const playingWith = (s: SoccerState, t: Team): number => Math.max(0, PLAYERS_ON_FIELD - s.scores[t].reds);
