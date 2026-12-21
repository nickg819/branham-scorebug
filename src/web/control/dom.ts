import type { Action, BasketballState } from '../../shared/types';

export type Post = (a: Action) => void;

// a card of controls; update redraws it from the hub's state
export interface Panel<S = BasketballState> {
	root: HTMLElement;
	update(s: S): void;
	newGame?(): void; // drops what the operator set for the old game
}

// a panel with a clock face that redraws between hub states
export interface ClockPanel<S = BasketballState> extends Panel<S> {
	tick(now: number): void;
}

type Child = Node | string;

export function h<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	cls: string,
	...kids: Child[]
): HTMLElementTagNameMap[K] {
	const e = document.createElement(tag);
	if (cls) e.className = cls;
	e.append(...kids);
	return e;
}

export function button(label: string, onClick: () => void, cls = ''): HTMLButtonElement {
	const b = h('button', cls, label);
	b.type = 'button';
	b.addEventListener('click', onClick);
	return b;
}

export function row(...kids: Child[]): HTMLDivElement {
	return h('div', 'row', ...kids);
}

export function label(text: string): HTMLSpanElement {
	return h('span', 'lbl', text);
}

let nextId = 0;

// names a control by visible text; aria-labelledby follows that text when it changes (team names)
export function nameBy(target: HTMLElement, ...sources: HTMLElement[]): void {
	const ids = sources.map((s) => {
		if (!s.id) s.id = `lbl-${++nextId}`;
		return s.id;
	});
	target.setAttribute('aria-labelledby', ids.join(' '));
}

export function card(title: string | Node, ...kids: Child[]): HTMLElement {
	return h('section', 'card', h('h2', '', title), ...kids);
}

// segmented switch; set(value) marks the active option
export function segmented<T extends string>(
	options: [T, string][],
	onPick: (v: T) => void,
): { root: HTMLElement; set(v: T | null): void } {
	const root = h('span', 'seg');
	const btns = options.map(([v, text]) => {
		const b = button(text, () => onPick(v));
		b.dataset.value = v;
		return b;
	});
	root.append(...btns);
	root.setAttribute('role', 'group');
	return {
		root,
		set(v) {
			btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === v)));
		},
	};
}
