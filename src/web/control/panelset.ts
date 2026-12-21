import type { GameState, Sport } from '../../shared/types';
import type { ClockPanel, Panel } from './dom';

// a sport's dock: its cards top to bottom, and the one with a clock face (null: no clock to tick)
export interface PanelSet {
	sport: Sport;
	panels: Panel<GameState>[];
	clock: ClockPanel<GameState> | null;
}

// where a card sits on the board: the bug and clock in the middle, a team on each side (Branham on the right, as on
// the bug), the rest of the game below and the rules and reset at the bottom. A card with no zone goes below.
export type Zone = 'center' | 'away' | 'home' | 'deck' | 'rare';

export function zone<P extends { root: HTMLElement }>(z: Zone, p: P): P {
	p.root.dataset.zone = z;
	return p;
}

// a sport's panel takes only that sport's state
export function forSport<S extends GameState>(is: (s: GameState) => s is S, p: Panel<S>): Panel<GameState> {
	return { ...p, update: (s) => { if (is(s)) p.update(s); } };
}

export function clockForSport<S extends GameState>(is: (s: GameState) => s is S, c: ClockPanel<S>): ClockPanel<GameState> {
	return { ...forSport(is, c), tick: c.tick };
}
