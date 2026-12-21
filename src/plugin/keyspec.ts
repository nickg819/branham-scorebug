import type { CardKind, GameState, Kick, Sport, Team, TimeoutKind } from '../shared/types';
import type { BaseballKind, BaseballSettings } from './baseball-keys';
import type { FootballKind, FootballSettings } from './football-keys';
import type { ShowKind, ShowSettings } from './show-keys';
import type { VolleyballKind, VolleyballSettings } from './volleyball-keys';

export type KeyKind =
	| 'score' | 'foul' | 'timeout' | 'clock' | 'period' | 'visibility' | 'note' | 'doubleFoul'
	| 'card' | 'pk' | 'final' | 'clockAdjust' | 'horn'
	| VolleyballKind | BaseballKind | FootballKind | ShowKind;

// type aliases, not interfaces: the SDK needs an index signature
export type KeySettings = {
	team?: Team; delta?: number | string; kind?: TimeoutKind; text?: string; noteTeam?: Team | 'none';
	sport?: Sport; // the sport a layout key belongs to; a key without one follows the loaded game
	cardKind?: CardKind; pkResult?: Kick | 'undo'; seconds?: number | string;
} & VolleyballSettings & BaseballSettings & FootballSettings & ShowSettings;

// main is what a press does, in the largest text; bottom is the value it changes
export interface KeySpec { bg: string; fg: string; top: string; main: string; bottom?: string; highlight?: string }

export const NEUTRAL = '#1b1c20';
export const WHITE = '#ffffff';

export const spec = (bg: string, top: string, main: string, bottom?: string, highlight?: string): KeySpec =>
	({ bg, fg: WHITE, top, main, bottom, highlight });

// an amount not chosen yet reads '?'
export const signed = (d: number | string | undefined): string =>
	d === undefined || Number.isNaN(Number(d)) ? '?' : Number(d) > 0 ? `+${Number(d)}` : String(Number(d));

export type Builder<S extends GameState> = (set: KeySettings, s: S, now: number) => KeySpec;

// team-bound keys show a placeholder until the inspector sets a team
export const forTeam = <S extends GameState>(label: string, build: (t: Team, set: KeySettings, s: S) => KeySpec): Builder<S> =>
	(set, s) => (set.team === 'home' || set.team === 'away' ? build(set.team, set, s) : spec(NEUTRAL, label, '?'));

// a key built for the other sport: dimmed, named for its sport
const DIM = { bg: '#2a2b30', fg: '#8d8f9c' };
export const inertFace = (label: string): KeySpec => ({ ...DIM, top: label, main: '-' });
export const dimmed = (k: KeySpec): KeySpec => ({ ...k, ...DIM, highlight: undefined });
export const loadFace = (label: string): KeySpec => ({ ...DIM, fg: '#f5c518', top: 'LOAD A', main: label, bottom: 'GAME' });

// what one sport contributes to the Stream Deck keys; a sport's file is the only place it is written
export interface SportKeys<S extends GameState> {
	label: string;
	// only the kinds this sport uses; the rest draw an inert face
	faces: Partial<Record<KeyKind, Builder<S>>>;
	// raw action, checked by parseAction; null refuses the press
	action(kind: KeyKind, set: KeySettings, s?: S): unknown;
	// true: a press that changes nothing alerts instead of sending
	dryRun: boolean;
}

export const amount = (set: KeySettings): number | undefined => (set.delta === undefined ? undefined : Number(set.delta));

// a setting that means exactly one up or one down
export const unitStep = (v: number | string | undefined): 1 | -1 | null => (Number(v) === 1 ? 1 : Number(v) === -1 ? -1 : null);
export const useOne = (top: string): KeySpec => spec(NEUTRAL, top, '?', 'USE +1/-1');

// clockAdjust amount: whole minutes read +1m, others +1s
export function adjustLabel(seconds: number | string | undefined): string {
	const n = Number(seconds);
	if (seconds === undefined || seconds === '' || !Number.isFinite(n)) return '?';
	const sign = n > 0 ? '+' : n < 0 ? '-' : '';
	const a = Math.abs(n);
	return a >= 60 && a % 60 === 0 ? `${sign}${a / 60}m` : `${sign}${a}s`;
}
