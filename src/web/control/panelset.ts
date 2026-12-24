import type { GameState, Sport } from '../../shared/types';
import type { ClockPanel, Panel } from './dom';

// a sport's dock: its cards top to bottom, and the one with a clock face (null: no clock to tick)
export interface PanelSet {
	sport: Sport;
	panels: Panel<GameState>[];
	clock: ClockPanel<GameState> | null;
	showZone?: Zone; // where Broadcast goes when the middle column is taken
}

// where a card sits on the board: the bug and clock in the middle, a team on each side (Branham on the right, as on
// the bug), and the rest of the game in three columns below, each stacking its own cards. A card with no zone goes in
// the left one. The order here is also the order down a narrow dock and the keyboard order.
export const ZONES = ['center', 'away', 'home', 'left', 'middle', 'right'] as const;
export type Zone = (typeof ZONES)[number];

export const zoneOf = (root: HTMLElement): Zone => (root.dataset.zone as Zone | undefined) ?? 'left';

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
