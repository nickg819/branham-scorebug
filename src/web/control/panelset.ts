import { COLUMNS, type CardLayout, type LayoutView } from '../../shared/layout';
import type { GameState, Sport } from '../../shared/types';
import type { ClockPanel, Panel } from './dom';

// a sport's dock: its cards top to bottom, and the one with a clock face (null: no clock to tick)
export interface PanelSet {
	sport: Sport;
	panels: Panel<GameState>[];
	clock: ClockPanel<GameState> | null;
	// where Broadcast and Stream check go when their usual columns, the middle and the left, are full
	showColumn?: Column;
	streamColumn?: Column;
}

// a card's usual column on a wide screen: the bug and clock in the middle, a team on each side (Branham on the right,
// as on the bug). The order of the cards in a set is their order in a column and down a narrow dock.
const COLUMN_NAMES = ['left', 'middle', 'right'] as const;
export type Column = (typeof COLUMN_NAMES)[number];

// names a card, so a saved layout can find it again, and gives it its usual column. Keep the names: layouts use them
export function place<P extends { root: HTMLElement }>(column: Column, id: string, p: P): P {
	p.root.dataset.card = id;
	p.root.dataset.column = column;
	return p;
}

export const cardId = (root: HTMLElement): string => root.dataset.card ?? '';

// the layout before anyone moves a card
export function usualLayout(panels: { root: HTMLElement }[], view: LayoutView): CardLayout {
	const ids = (roots: HTMLElement[]): string[] => roots.map(cardId);
	const roots = panels.map((p) => p.root);
	if (COLUMNS[view] === 1) return [ids(roots)];
	return COLUMN_NAMES.map((name) => ids(roots.filter((r) => r.dataset.column === name)));
}

// a sport's panel takes only that sport's state
export function forSport<S extends GameState>(is: (s: GameState) => s is S, p: Panel<S>): Panel<GameState> {
	return { ...p, update: (s) => { if (is(s)) p.update(s); } };
}

export function clockForSport<S extends GameState>(is: (s: GameState) => s is S, c: ClockPanel<S>): ClockPanel<GameState> {
	return { ...forSport(is, c), tick: c.tick };
}
