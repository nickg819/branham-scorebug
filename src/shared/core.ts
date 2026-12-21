import { NOTE_UP_MS } from './constants';
import type { Action, CoreState, Design, GameEvent, Sport, Team, TeamInfo } from './types';

export interface CoreResult<S extends CoreState> {
	state: S;
	events: GameEvent[];
}

export function setVisible<S extends CoreState>(s: S, value: boolean): CoreResult<S> {
	if (s.visible === value) return { state: s, events: [] };
	return { state: { ...s, visible: value }, events: [{ type: value ? 'enter' : 'exit' }] };
}

export const toggleVisible = <S extends CoreState>(s: S, value?: boolean): CoreResult<S> => setVisible(s, value ?? !s.visible);

export const replay = <S extends CoreState>(s: S): CoreResult<S> => ({ state: { ...s, visible: true }, events: [{ type: 'enter' }] });

export const setDesign = <S extends CoreState>(s: S, value: Design): S => ({ ...s, design: value });

export const showNote = <S extends CoreState>(s: S, text: string, team: Team | 'none', now: number): S => ({
	...s, note: { text, team, until: now + NOTE_UP_MS },
});

export const hideNote = <S extends CoreState>(s: S): S => ({ ...s, note: { ...s.note, until: null } });

// returns the same object when nothing expires
export function expireNote<S extends CoreState>(s: S, now: number): S {
	if (s.note.until === null || s.note.until > now) return s;
	return hideNote(s);
}

export type HandlerMap<S extends CoreState> = {
	[K in Action['type']]?: (s: S, a: Extract<Action, { type: K }>, now: number) => CoreResult<S>;
};

// an action with no handler leaves the state as it is
export function runHandlers<S extends CoreState>(map: HandlerMap<S>, s: S, a: Action, now: number): CoreResult<S> {
	// the map keys each handler to its own action; a lookup by a.type cannot show TypeScript that
	const handler = map[a.type] as ((s: S, a: Action, now: number) => CoreResult<S>) | undefined;
	return handler ? handler(s, a, now) : { state: s, events: [] };
}

const done = <S extends CoreState>(state: S): CoreResult<S> => ({ state, events: [] });

// the actions every sport handles the same way
export function coreHandlers<S extends CoreState>(): HandlerMap<S> {
	return {
		visible: (s, a) => toggleVisible(s, a.value),
		replay: (s) => replay(s),
		design: (s, a) => done(setDesign(s, a.value)),
		note: (s, a, now) => done(showNote(s, a.text, a.team, now)),
		hideNote: (s) => done(hideNote(s)),
		horn: (s) => ({ state: s, events: [{ type: 'horn' }] }),
	};
}

// clock 0 and stopped, shown, no note; a sport sets the rest
export function freshCore<K extends Sport>(sport: K, teams: Record<Team, TeamInfo>, design: Design): CoreState & { sport: K } {
	return {
		version: 1,
		sport,
		design,
		teams,
		clock: { remainingMs: 0, runningSince: null },
		visible: true,
		note: { text: '', team: 'none', until: null },
	};
}

// a reset replays the entrance when the bug is visible
export const restarted = <S extends CoreState>(fresh: S): CoreResult<S> => ({ state: fresh, events: fresh.visible ? [{ type: 'enter' }] : [] });
