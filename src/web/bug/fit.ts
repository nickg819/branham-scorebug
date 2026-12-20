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

// long team names shrink to fit their slot instead of being cut off
export function fitText(el: HTMLElement, min = 24): void {
	el.style.fontSize = '';
	let size = parseFloat(getComputedStyle(el).fontSize);
	while (el.scrollWidth > el.clientWidth && size > min) el.style.fontSize = `${--size}px`;
}
