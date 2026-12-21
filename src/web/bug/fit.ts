import { all } from './anim';

const PLATE_NAME_MIN = 19; // px; every listed school fits at full size
const counts = new WeakMap<Element, number>();

// stops any count running on el; a newer count on an element wins
export function stopCount(el: Element): number {
	const id = (counts.get(el) ?? 0) + 1;
	counts.set(el, id);
	return id;
}

export function countUp(el: HTMLElement, from: number, to: number, duration: number, delay = 0): void {
	const start = performance.now() + delay;
	const id = stopCount(el);
	const step = (now: number): void => {
		if (counts.get(el) !== id) return;
		const t = Math.min(1, Math.max(0, (now - start) / duration));
		el.textContent = String(Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3))));
		if (t < 1) requestAnimationFrame(step);
	};
	requestAnimationFrame(step);
}

// scrollWidth rounds, and half a pixel over is enough for an ellipsis: measure the text itself
function overflows(el: HTMLElement): boolean {
	const text = document.createRange();
	text.selectNodeContents(el);
	return text.getBoundingClientRect().width > el.getBoundingClientRect().width + 0.01;
}

// a pixel at a time, until it fits or reaches min
export function shrinkUntil(el: HTMLElement, min: number, fits: () => boolean): void {
	let size = parseFloat(getComputedStyle(el).fontSize);
	while (!fits() && size > min) el.style.fontSize = `${--size}px`;
}

// long team names shrink to fit their slot instead of being cut off
export function fitText(el: HTMLElement, min = 24): void {
	el.style.fontSize = '';
	shrinkUntil(el, min, () => !overflows(el));
}

export function fitPlateNames(root: HTMLElement): void {
	all('.c-plate .name', root).forEach((el) => fitText(el, PLATE_NAME_MIN));
}
