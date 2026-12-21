import { NOTE_UP_MS } from './constants';
import type { CoreState, Design, GameEvent, Team } from './types';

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
