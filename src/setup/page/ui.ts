import { h } from '../../web/control/dom';

// Small form pieces for the setup page. Classes carry an s- prefix: bug.css styles bare .logo, .name, .tab and more.

export function btn(text: string, onClick: () => void, cls = ''): HTMLButtonElement {
	const b = h('button', `s-btn ${cls}`.trim(), text);
	b.type = 'button';
	b.addEventListener('click', onClick);
	return b;
}

export type Tone = 'info' | 'warn' | 'error';

export function note(text: string, tone: Tone = 'info', ...actions: HTMLElement[]): HTMLElement {
	const el = h('div', `s-note ${tone}`, h('span', '', text));
	if (actions.length) el.append(h('div', 's-row', ...actions));
	if (tone !== 'info') el.setAttribute('role', 'status');
	return el;
}

export interface Toggle {
	root: HTMLElement;
	set(on: boolean, disabled: boolean): void;
}

export function toggle(text: string, onChange: (on: boolean) => void): Toggle {
	const box = h('input', 's-switch');
	box.type = 'checkbox';
	box.setAttribute('role', 'switch');
	box.addEventListener('change', () => onChange(box.checked));
	return {
		root: h('label', 's-inline', box, text),
		set(on, disabled) {
			box.checked = on;
			box.disabled = disabled;
		},
	};
}

// a labeled control stacked over its input
export function field(text: string, control: HTMLElement, hint = ''): HTMLElement {
	const lbl = h('label', 's-field', h('span', 's-label', text), control);
	if (hint) lbl.append(h('span', 's-hint', hint));
	return lbl;
}

export function textInput(max: number, placeholder: string, onInput: (v: string) => void): HTMLInputElement {
	const el = h('input', 's-text');
	Object.assign(el, { type: 'text', maxLength: max, placeholder, required: true, spellcheck: false, autocomplete: 'off' });
	el.addEventListener('input', () => onInput(el.value));
	return el;
}

export function select(options: [string, string][], onPick: (v: string) => void): HTMLSelectElement {
	const el = h('select', 's-select');
	el.append(...options.map(([value, text]) => Object.assign(h('option', '', text), { value })));
	el.addEventListener('change', () => onPick(el.value));
	return el;
}

export function section(title: string, ...kids: HTMLElement[]): HTMLElement {
	return h('section', 's-card', h('h2', '', title), ...kids);
}
