import { button, h } from './dom';

// the header's Move cards switch; while it is on the cards can be dragged and their controls are off
export function arrangeBar(setArranging: (on: boolean) => void, onReset: () => void): HTMLElement {
	let on = false;
	const reset = button('Reset layout', onReset, 'sub');
	const hint = h('span', 'hint', 'Drag a card, or select one and use the arrow keys.');
	const toggle = button('Move cards', () => set(!on), 'sub');
	const set = (next: boolean): void => {
		on = next;
		toggle.textContent = on ? 'Done' : 'Move cards';
		toggle.className = on ? 'go' : 'sub';
		reset.hidden = hint.hidden = !on;
		setArranging(on);
	};
	window.addEventListener('keydown', (e) => { if (on && e.key === 'Escape') set(false); });
	reset.hidden = hint.hidden = true;
	return h('div', 'arrange', hint, reset, toggle);
}
