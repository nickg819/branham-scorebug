import { h } from './dom';

// dragging a card: it follows the pointer while an outline shows the place it will snap into
export interface DragHost {
	columns(): HTMLElement[];
	active(): boolean;
	dropped(): void; // the card is in its new place
	canceled(): void;
}

interface Drag {
	card: HTMLElement;
	slot: HTMLElement; // the outline
	pointer: number;
	dx: number; // from the pointer to the card's corner
	dy: number;
	x: number;
	y: number;
	frame: number;
}

const EDGE = 70; // px from the window's top or bottom where the page starts to scroll
const SCROLL = 14;

function follow(d: Drag): void {
	d.card.style.left = `${d.x - d.dx}px`;
	d.card.style.top = `${d.y - d.dy}px`;
}

// the column under the pointer, or the nearest one
function columnAt(columns: HTMLElement[], x: number): HTMLElement {
	return columns.find((c) => x < c.getBoundingClientRect().right) ?? columns[columns.length - 1];
}

function placeSlot(d: Drag, columns: HTMLElement[]): void {
	const col = columnAt(columns, d.x);
	const rest = (Array.from(col.children) as HTMLElement[]).filter((e) => e !== d.card && e !== d.slot && !e.hidden);
	const next = rest.find((e) => {
		const r = e.getBoundingClientRect();
		return d.y < r.top + r.height / 2;
	}) ?? null;
	const after = d.slot.nextElementSibling === d.card ? d.card.nextElementSibling : d.slot.nextElementSibling;
	if (d.slot.parentElement !== col || after !== next) col.insertBefore(d.slot, next);
}

function lift(e: PointerEvent, card: HTMLElement): Drag {
	const r = card.getBoundingClientRect();
	const slot = h('div', 'slot');
	slot.style.height = `${r.height}px`;
	card.before(slot);
	card.style.width = `${r.width}px`;
	card.classList.add('dragging');
	return { card, slot, pointer: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, frame: 0 };
}

function release(d: Drag): void {
	cancelAnimationFrame(d.frame);
	d.card.classList.remove('dragging');
	d.card.removeAttribute('style');
}

function scrollAtEdge(y: number): void {
	if (y < EDGE) window.scrollBy(0, -SCROLL);
	else if (y > window.innerHeight - EDGE) window.scrollBy(0, SCROLL);
}

export function watchDrag(root: HTMLElement, host: DragHost): { cancel(): void } {
	let drag: Drag | null = null;

	// runs each frame, so holding a card at the window's edge keeps scrolling
	const frame = (): void => {
		if (!drag) return;
		scrollAtEdge(drag.y);
		follow(drag);
		placeSlot(drag, host.columns());
		drag.frame = requestAnimationFrame(frame);
	};
	const end = (keep: boolean): void => {
		if (!drag) return;
		const d = drag;
		drag = null;
		release(d);
		const moved = keep && d.slot.nextElementSibling !== d.card; // a click or a drop in place changes nothing
		if (moved) d.slot.replaceWith(d.card);
		else d.slot.remove();
		if (moved) host.dropped();
		else host.canceled();
	};
	// takes the pointer's place when it is the one dragging
	const track = (e: PointerEvent): Drag | null => {
		if (drag?.pointer !== e.pointerId) return null;
		drag.x = e.clientX;
		drag.y = e.clientY;
		return drag;
	};

	root.addEventListener('pointerdown', (e) => {
		const card = (e.target as HTMLElement).closest<HTMLElement>('[data-card]');
		if (!host.active() || drag || !card || e.button !== 0) return;
		e.preventDefault();
		card.focus({ preventScroll: true });
		drag = lift(e, card);
		root.setPointerCapture(e.pointerId);
		frame();
	});
	root.addEventListener('pointermove', track);
	root.addEventListener('pointerup', (e) => {
		const d = track(e);
		if (!d) return;
		placeSlot(d, host.columns());
		end(true);
	});
	root.addEventListener('pointercancel', (e) => { if (track(e)) end(false); });
	window.addEventListener('keydown', (e) => { if (drag && e.key === 'Escape') { e.stopImmediatePropagation(); end(false); } }, true);
	return { cancel: () => end(false) };
}
