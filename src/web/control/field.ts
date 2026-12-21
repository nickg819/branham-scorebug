import { button, h } from './dom';
import type { Checked } from './validate';

export interface Field {
	root: HTMLElement;
	input: HTMLInputElement;
	setValue(v: string): void;
	enable(on: boolean): void;
}

function textField(placeholder: string, inputMode: 'numeric' | 'text'): HTMLInputElement {
	return Object.assign(h('input', 'num-in'), { type: 'text', inputMode, placeholder });
}

// a draft input with a Set button; posts only after check passes, else shows the error inline
export function field(
	placeholder: string,
	check: (text: string) => Checked,
	onSet: (value: number) => void,
	inputMode: 'numeric' | 'text' = 'numeric',
): Field {
	const input = textField(placeholder, inputMode);
	const err = h('span', 'err');
	err.setAttribute('role', 'alert');
	const submit = (): void => {
		const r = check(input.value);
		err.textContent = r.ok ? '' : r.error;
		if (r.ok) onSet(r.value);
	};
	input.addEventListener('keydown', (e) => {
		if (e.key === 'Enter') submit();
	});
	input.addEventListener('input', () => {
		err.textContent = '';
	});
	const set = button('Set', submit, 'set');
	const root = h('span', 'field', input, set, err);
	return {
		root,
		input,
		// never overwrite what the operator is typing
		setValue(v) {
			if (document.activeElement !== input) input.value = v;
		},
		enable(on) {
			input.disabled = !on;
			set.disabled = !on;
		},
	};
}
