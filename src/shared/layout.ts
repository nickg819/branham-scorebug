import type { Obj } from './parse';
import type { Sport } from './types';

// where the operator put the control panel's cards: card ids by column. A wide window and a narrow dock keep their own.
export type CardLayout = string[][];
export type LayoutView = 'wide' | 'dock';
export type CardLayouts = Partial<Record<LayoutView, CardLayout>>;
export type SavedLayouts = Partial<Record<Sport, CardLayouts>>;

export const COLUMNS: Record<LayoutView, number> = { wide: 3, dock: 1 };
const CARD_ID = /^[a-z][a-z-]{0,23}$/;
const CARDS_MAX = 24;

export const isView = (v: unknown): v is LayoutView => v === 'wide' || v === 'dock';

// checks a layout from the page or from disk; every id once, one list per column
export function parseLayout(raw: unknown, view: LayoutView): CardLayout | null {
	if (!Array.isArray(raw) || raw.length !== COLUMNS[view] || !raw.every(Array.isArray)) return null;
	const ids: unknown[] = raw.flat();
	if (ids.length > CARDS_MAX || new Set(ids).size !== ids.length) return null;
	return ids.every((id) => typeof id === 'string' && CARD_ID.test(id)) ? (raw as CardLayout) : null;
}

export function parseLayouts(raw: unknown): CardLayouts {
	if (typeof raw !== 'object' || raw === null) return {};
	const o = raw as Obj;
	const wide = parseLayout(o.wide, 'wide');
	const dock = parseLayout(o.dock, 'dock');
	return { ...(wide ? { wide } : {}), ...(dock ? { dock } : {}) };
}

// the saved layout with today's cards: a card that is gone is dropped, a new one follows its usual neighbor
export function arrange(saved: CardLayout | undefined, usual: CardLayout): CardLayout {
	if (!saved) return usual.map((col) => [...col]);
	const known = new Set(usual.flat());
	const out = usual.map((_, i) => (saved[i] ?? []).filter((id) => known.has(id)));
	const placed = new Set(out.flat());
	usual.forEach((col, c) => col.forEach((id, i) => {
		if (placed.has(id)) return;
		const home = out.find((list) => i > 0 && list.includes(col[i - 1])) ?? out[c];
		home.splice(i > 0 ? home.indexOf(col[i - 1]) + 1 : 0, 0, id);
	}));
	return out;
}

// one arrow-key step: up or down in the column, or across to the same height in the next one
export function step(layout: CardLayout, id: string, key: string): CardLayout {
	const from = layout.findIndex((col) => col.includes(id));
	if (from < 0) return layout;
	const at = layout[from].indexOf(id);
	const to = from + (key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0);
	const index = at + (key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0);
	if (to < 0 || to >= layout.length || index < 0 || (to === from && index >= layout[from].length)) return layout;
	const out = layout.map((col) => col.filter((other) => other !== id));
	out[to].splice(index, 0, id);
	return out;
}
