// a small DOM stand-in: elements keep their children, fields and listeners, and tests find and fire them
type Listener = (e: { key?: string }) => void;

export class FakeEl {
	className = '';
	value = '';
	textContent = '';
	hidden = false;
	disabled = false;
	checked = false;
	id = '';
	type = '';
	dataset: Record<string, string> = {};
	style: Record<string, string> = {};
	kids: Array<FakeEl | string> = [];
	attrs = new Map<string, string>();
	listeners = new Map<string, Listener[]>();
	classList = { add: (c: string): void => { this.className = `${this.className} ${c}`.trim(); }, remove: (): void => {}, toggle: (): void => {}, contains: (): boolean => false };
	constructor(public tag: string) {}
	append(...kids: Array<FakeEl | string>): void { this.kids.push(...kids); }
	prepend(...kids: Array<FakeEl | string>): void { this.kids.unshift(...kids); }
	replaceChildren(...kids: Array<FakeEl | string>): void { this.kids = kids; }
	remove(): void {}
	setAttribute(k: string, v: string): void { this.attrs.set(k, v); }
	removeAttribute(k: string): void { this.attrs.delete(k); }
	addEventListener(type: string, fn: Listener): void { this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]); }
	fire(type: string, e: { key?: string } = {}): void { this.listeners.get(type)?.forEach((fn) => fn(e)); }
	text(): string { return this.kids.map((k) => (typeof k === 'string' ? k : k.text())).join('') || this.textContent; }
	querySelectorAll(tag: string): FakeEl[] { return this.all().filter((e) => e.tag === tag); }
	querySelector(tag: string): FakeEl | null { return this.querySelectorAll(tag)[0] ?? null; }
	all(): FakeEl[] { return this.kids.flatMap((k) => (typeof k === 'string' ? [] : [k, ...k.all()])); }
}

export const asEl = (e: FakeEl): HTMLElement => e as unknown as HTMLElement;
export const find = (root: FakeEl, pred: (e: FakeEl) => boolean): FakeEl => {
	const hit = root.all().find(pred);
	if (!hit) throw new Error('no such element');
	return hit;
};
export const document = { createElement: (tag: string): FakeEl => new FakeEl(tag), activeElement: null as FakeEl | null };
