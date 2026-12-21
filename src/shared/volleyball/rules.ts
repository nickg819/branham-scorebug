import { freshCore } from '../core';
import type { Design, Glyph, Team, TeamInfo } from '../types';
import type { VbCardKind, VbPhase, VbSet, VolleyballRules, VolleyballState } from './types';

const TEAMS: Team[] = ['home', 'away'];

export const isDeciding = (r: VolleyballRules, index: number): boolean => index === r.bestOf - 1;

export const target = (r: VolleyballRules, index: number): number => (isDeciding(r, index) ? r.decPts : r.setPts);

export const points = (set: VbSet, team: Team): number => set.log.filter((t) => t === team).length;

// as if team `plus` scored one more point
function winnerWith(r: VolleyballRules, set: VbSet, index: number, plus: Team | null): Team | null {
	const h = points(set, 'home') + (plus === 'home' ? 1 : 0);
	const a = points(set, 'away') + (plus === 'away' ? 1 : 0);
	const top = Math.max(h, a);
	const t = target(r, index);
	const won = (top >= t && Math.abs(h - a) >= r.winBy) || (r.cap > 0 && top >= t + r.cap && h !== a);
	if (!won) return null;
	return h > a ? 'home' : 'away';
}

export const setWinner = (r: VolleyballRules, set: VbSet, index: number): Team | null => winnerWith(r, set, index, null);

export const setsWon = (s: VolleyballState, team: Team): number =>
	Math.max(0, s.adj[team] + s.sets.filter((set, i) => i <= s.cur && setWinner(s.rules, set, i) === team).length);

export const needed = (r: VolleyballRules): number => Math.ceil(r.bestOf / 2);

// won enough sets; the tally falls short when sets were skipped by hand
export const hasMajority = (s: VolleyballState, team: Team): boolean => setsWon(s, team) >= needed(s.rules);

// the deciding set always ends the match, whatever the tally
export const matchWinner = (s: VolleyballState): Team | null =>
	TEAMS.find((t) => hasMajority(s, t)) ?? (isDeciding(s.rules, s.cur) ? setWinner(s.rules, s.sets[s.cur], s.cur) : null);

// a set given by hand can win the match with a set unfinished; one won on points still allows an extra set
export function phaseOf(s: VolleyballState): VbPhase {
	if (TEAMS.some((t) => s.adj[t] > 0 && hasMajority(s, t))) return 'final';
	if (!setWinner(s.rules, s.sets[s.cur], s.cur)) return 'play';
	return matchWinner(s) ? 'final' : 'break';
}

// rally scoring: the last rally's winner serves
export const server = (set: VbSet): Team => set.serve ?? set.log[set.log.length - 1] ?? set.first;

// 'set' or 'match' when the team's next point would win it; both teams can have it at once
export function pointForTeam(s: VolleyballState, team: Team): 'set' | 'match' | null {
	if (phaseOf(s) !== 'play') return null;
	if (winnerWith(s.rules, s.sets[s.cur], s.cur, team) !== team) return null;
	const decides = isDeciding(s.rules, s.cur) && matchWinner(s) === null;
	return decides || setsWon(s, team) + 1 >= needed(s.rules) ? 'match' : 'set';
}

// the first team (home first) that wins the set, or the match, with its next point
export function pointFor(s: VolleyballState): { team: Team; kind: 'set' | 'match' } | null {
	for (const team of TEAMS) {
		const kind = pointForTeam(s, team);
		if (kind) return { team, kind };
	}
	return null;
}

export const newSet = (first: Team): VbSet => ({ first, serve: null, log: [], to: { home: 0, away: 0 }, subs: { home: 0, away: 0 } });

export function freshVolleyball(rules: VolleyballRules, teams: Record<Team, TeamInfo>, design: Design): VolleyballState {
	return {
		...freshCore('volleyball', teams, design),
		rules,
		sets: [newSet('home')],
		cur: 0,
		timeout: null,
		adj: { home: 0, away: 0 },
		hist: 'auto',
		pending: { home: '', away: '' },
	};
}

// point: the card gives the other team a point and the serve
export const CARD_SPEC: Record<VbCardKind, { head: string; glyphs: Glyph[]; point: boolean }> = {
	yellow: { head: 'YELLOW CARD', glyphs: ['yellow'], point: false },
	red: { head: 'RED CARD', glyphs: ['red'], point: true },
	dq: { head: 'DISQUALIFIED', glyphs: ['yellow', 'red'], point: true },
	delayW: { head: 'DELAY WARNING', glyphs: ['yellow'], point: false },
	delayP: { head: 'DELAY PENALTY', glyphs: ['red'], point: true },
};
