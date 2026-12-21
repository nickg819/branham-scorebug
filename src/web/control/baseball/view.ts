import { atBat, endReason, runs, type EndReason } from '../../../shared/baseball/rules';
import type { BaseballState } from '../../../shared/baseball/types';
import type { Team } from '../../../shared/types';

export type Names = Record<Team, string>;
export type PitchLevel = 'ok' | 'near' | 'at';

const NEAR = 10;

const TIEBREAKER_NOTE = 'Tiebreaker innings: each half starts with a runner on 2nd.';

function leader(s: BaseballState, names: Names): string {
	return names[runs(s, 'home') >= runs(s, 'away') ? 'home' : 'away'].toUpperCase();
}

function reasonNote(r: EndReason, s: BaseballState, names: Names): string {
	const lead = leader(s, names);
	if (r.kind === 'run') return `Run rule: ${lead} leads by ${r.margin}+ after ${r.inning}. Next half calls Final.`;
	if (r.kind === 'walkoff') return `Walk-off: ${lead} leads. Press Final.`;
	return `Game over: ${lead} leads. Next half calls Final.`;
}

// what the operator should do next: run rule, walk-off, regulation over, tiebreaker reminder; '' otherwise
export function endNote(s: BaseballState, names: Names): string {
	if (s.phase === 'final') return 'Game over. Final is on the bug.';
	const r = endReason(s);
	if (r) return reasonNote(r, s, names);
	return s.rules.tbInn > 0 && s.inning >= s.rules.tbInn ? TIEBREAKER_NOTE : '';
}

// '14 A. LEE: 58 pitches, limit 110'; near within 10 of the limit, at it or over
export function pitchLine(s: BaseballState, team: Team): { text: string; level: PitchLevel } {
	const { name, pitches } = s.scores[team].pitcher;
	const limit = s.rules.pitchLimit;
	const text = `${name ? `${name}: ` : ''}${pitches} pitches${limit ? `, limit ${limit}` : ''}`;
	if (!limit) return { text, level: 'ok' };
	return { text, level: pitches >= limit ? 'at' : pitches >= limit - NEAR ? 'near' : 'ok' };
}

// the team at bat, or in a break the team coming up
export function atBatLine(s: BaseballState, names: Names): string {
	return s.phase === 'final' ? '' : `${names[atBat(s)].toUpperCase()} at bat`;
}

export const runLine = (s: BaseballState, team: Team): string => `${s.scores[team].hits} H, ${s.scores[team].errors} E`;

export const countLine = (s: BaseballState): string => `${s.balls}-${s.strikes}`;

export const outsLine = (s: BaseballState): string => `${Math.min(3, s.outs)} OUT${s.outs === 1 ? '' : 'S'}`;

export const namesOf = (s: BaseballState): Names => ({ home: s.teams.home.name, away: s.teams.away.name });

// an accessible name that starts with the visible text
export const buttonName = (visible: string, what: string, team: string): string =>
	[visible, what, team].filter(Boolean).join(', ');

// typed text in the Pitcher box outlasts a hub update only while the hub's pitcher is the one it was typed over
export const keepDraft = (draft: boolean, was: string, now: string): boolean => draft && was === now;

// leaving the box empty or as the hub has it ends the draft
export const blurDraft = (value: string, hubName: string): boolean => {
	const v = value.trim().toUpperCase();
	return v !== '' && v !== hubName;
};
