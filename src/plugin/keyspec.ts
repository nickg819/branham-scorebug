import type { CardKind, GameState, Kick, Team, TimeoutKind } from '../shared/types';

export type KeyKind =
	| 'score' | 'foul' | 'timeout' | 'clock' | 'period' | 'visibility' | 'note' | 'doubleFoul'
	| 'card' | 'pk' | 'final' | 'clockAdjust';

export type KeySettings = {
	team?: Team; delta?: number | string; kind?: TimeoutKind; text?: string; noteTeam?: Team | 'none';
	cardKind?: CardKind; pkResult?: Kick | 'undo'; seconds?: number | string;
};

export interface KeySpec { bg: string; fg: string; top: string; main: string; bottom?: string; highlight?: string }

export const NEUTRAL = '#1b1c20';
export const WHITE = '#ffffff';

export const spec = (bg: string, top: string, main: string, bottom?: string, highlight?: string): KeySpec =>
	({ bg, fg: WHITE, top, main, bottom, highlight });

export const signed = (d: number | string | undefined): string | undefined =>
	d === undefined || Number.isNaN(Number(d)) ? undefined : Number(d) > 0 ? `+${Number(d)}` : String(Number(d));

export type Builder<S extends GameState> = (set: KeySettings, s: S, now: number) => KeySpec;

// team-bound keys show a placeholder until the inspector sets a team
export const forTeam = <S extends GameState>(label: string, build: (t: Team, set: KeySettings, s: S) => KeySpec): Builder<S> =>
	(set, s) => (set.team === 'home' || set.team === 'away' ? build(set.team, set, s) : spec(NEUTRAL, label, '?'));

// a key built for the other sport: dimmed, named for its sport
export const inertFace = (sport: 'BASKETBALL' | 'SOCCER'): KeySpec =>
	({ bg: '#2a2b30', fg: '#8d8f9c', top: sport, main: '-' });

// clockAdjust amount: whole minutes read +1m, others +1s
export function adjustLabel(seconds: number | string | undefined): string | undefined {
	const n = Number(seconds);
	if (seconds === undefined || seconds === '' || !Number.isFinite(n)) return undefined;
	const sign = n > 0 ? '+' : n < 0 ? '-' : '';
	const a = Math.abs(n);
	return a >= 60 && a % 60 === 0 ? `${sign}${a / 60}m` : `${sign}${a}s`;
}
