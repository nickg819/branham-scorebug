// DOM and animation helpers shared by the bug modules

export const EASE = 'cubic-bezier(.2,.8,.2,1)';
export const BACK = 'cubic-bezier(.34,1.56,.64,1)';

// first match; a missing element is a markup bug, so it throws
export function must<T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document): T {
	const el = root.querySelector<T>(sel);
	if (!el) throw new Error(`scorebug: missing ${sel}`);
	return el;
}

export const all = (sel: string, root: ParentNode = document): HTMLElement[] => Array.from(root.querySelectorAll<HTMLElement>(sel));

export const anim = (el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions): Animation =>
	el.animate(frames, { fill: 'backwards', easing: EASE, ...opts });

// interrupted animations reject .finished
export const quiet = (p: Promise<unknown>): void => {
	p.catch(() => undefined);
};

// named timeouts; setting a name again replaces the pending one
export class Timers {
	private ids = new Map<string, number>();

	set(name: string, fn: () => void, ms: number): void {
		this.clear(name);
		this.ids.set(name, window.setTimeout(() => {
			this.ids.delete(name);
			fn();
		}, ms));
	}

	clear(name: string): void {
		const id = this.ids.get(name);
		if (id !== undefined) window.clearTimeout(id);
		this.ids.delete(name);
	}

	clearAll(): void {
		this.ids.forEach((id) => window.clearTimeout(id));
		this.ids.clear();
	}
}
