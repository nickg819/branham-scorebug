import { arrange, COLUMNS, step, type CardLayout, type CardLayouts, type LayoutView } from '../../shared/layout';
import type { GameState } from '../../shared/types';
import { h, type Panel } from './dom';
import { watchDrag } from './drag';
import { cardId, usualLayout } from './panelset';

export interface Board {
	root: HTMLElement;
	show(panels: Panel<GameState>[], saved: CardLayouts | undefined): void; // another sport's cards
	setSaved(saved: CardLayouts | undefined): void; // what the hub has for this sport
	setArranging(on: boolean): void;
	reset(): void;
}

const WIDE = '(min-width: 1000px)'; // the same width as the board's columns in control.css
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

const cardsIn = (col: HTMLElement): HTMLElement[] => (Array.from(col.children) as HTMLElement[]).filter((e) => e.dataset.card);

// moves only what is out of place: a card being typed in keeps its focus and a playing stream keeps playing
function fill(col: HTMLElement, cards: HTMLElement[]): void {
	cardsIn(col).filter((c) => !cards.includes(c)).forEach((c) => c.remove());
	cards.forEach((c, i) => {
		const here = col.children[i];
		if (here !== c && here?.nextElementSibling === c) here.remove(); // that one moved down; it goes back in below
		if (col.children[i] !== c) col.insertBefore(c, col.children[i] ?? null);
	});
}

// in arrange mode a card is one thing to grab: its own controls are off and it takes the keyboard
function setGrab(root: HTMLElement, on: boolean): void {
	Array.from(root.children).forEach((kid) => { (kid as HTMLElement).inert = on; });
	if (on) root.tabIndex = 0;
	else root.removeAttribute('tabindex');
}

// the arrow keys move the selected card
function watchArrows(root: HTMLElement, active: () => boolean, move: (id: string, key: string) => void): void {
	root.addEventListener('keydown', (e) => {
		const card = e.target as HTMLElement;
		if (!active() || !card.dataset.card || !ARROWS.includes(e.key)) return;
		e.preventDefault();
		move(cardId(card), e.key);
		card.focus();
	});
}

// the cards in their columns: three on a wide screen, one in a dock
export function createBoard(onMove: (view: LayoutView, columns: CardLayout | null) => void): Board {
	const columns = Array.from({ length: COLUMNS.wide }, () => h('div', 'col'));
	const root = h('div', 'board', ...columns);
	const wide = window.matchMedia(WIDE);
	const view = (): LayoutView => (wide.matches ? 'wide' : 'dock');
	let panels: Panel<GameState>[] = [];
	let saved: CardLayouts = {};
	let arranging = false;

	const shown = (): HTMLElement[] => columns.slice(0, COLUMNS[view()]);
	const current = (): CardLayout => arrange(saved[view()], usualLayout(panels, view()));
	const draw = (): void => {
		const byId = new Map(panels.map((p) => [cardId(p.root), p.root]));
		const layout = current();
		columns.forEach((col, i) => fill(col, (layout[i] ?? []).flatMap((id) => byId.get(id) ?? [])));
	};
	const keep = (layout: CardLayout): void => {
		saved = { ...saved, [view()]: layout };
		draw();
		onMove(view(), layout);
	};
	const drag = watchDrag(root, {
		columns: shown,
		active: () => arranging,
		dropped: () => keep(shown().map((col) => cardsIn(col).map(cardId))),
		canceled: draw,
	});
	wide.addEventListener('change', () => { drag.cancel(); draw(); });
	watchArrows(root, () => arranging, (id, key) => {
		const before = current();
		const next = step(before, id, key);
		if (next !== before) keep(next);
	});

	return {
		root,
		show(next, layouts) {
			drag.cancel();
			panels = next;
			saved = layouts ?? {};
			panels.forEach((p) => setGrab(p.root, arranging));
			draw();
		},
		setSaved(next) {
			const before = JSON.stringify(current());
			saved = next ?? {};
			if (JSON.stringify(current()) === before) return;
			drag.cancel();
			draw();
		},
		setArranging(on) {
			drag.cancel();
			arranging = on;
			root.classList.toggle('arranging', on);
			panels.forEach((p) => setGrab(p.root, on));
		},
		reset() {
			drag.cancel();
			saved = { ...saved, [view()]: undefined };
			draw();
			onMove(view(), null);
		},
	};
}
