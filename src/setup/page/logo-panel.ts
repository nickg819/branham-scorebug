import { h } from '../../web/control/dom';
import { circleFor, toRgb, type CircleColor } from '../colors';
import { isMostlyLight, isSmall, paintCircle, type RGBAImage } from '../logo';
import { cleanLogo, classify, decodeFile, defaultRemove, revoke, toPng, type Background, type CleanOptions } from './image';
import type { LogoResult, TeamDraft } from './model';
import { logoJobs } from './pending';
import { btn, note, toggle, type Tone } from './ui';

const ACCEPT = 'image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg';
const SLIDER_MS = 120;

interface Source {
	img: RGBAImage;
	bg: Background;
	svg: boolean;
}

interface Mark {
	pixels: RGBAImage;
	light: boolean;
	png: Uint8Array | undefined;
}

export interface LogoEvents {
	onMark: (pixels: RGBAImage | null) => void; // the logo without its circle, before it is painted; null when it did not come from a file
	onLogo: (r: LogoResult | null) => void; // the finished logo, again whenever its circle changes color
}

export interface LogoPanel {
	root: HTMLElement;
	setPrepared(r: LogoResult | null): void;
	load(f: File): Promise<boolean>; // as if picked: cleaned up, with its colors offered; false when it failed
	recolor(): void; // the team colors changed: a circle that uses them is painted again
	stamp(): number; // changes whenever a logo is loaded, cleaned up or cleared
	show(text: string, tone: Tone): void;
}

function figure(caption: string): { root: HTMLElement; img: HTMLImageElement } {
	const img = h('img', 's-logo-img');
	img.alt = '';
	img.hidden = true;
	return { root: h('figure', 's-fig', h('div', 's-check', img), h('figcaption', '', caption)), img };
}

function setSrc(img: HTMLImageElement, url: string | null): void {
	if (url) img.src = url;
	else img.removeAttribute('src');
	img.hidden = !url;
}

class Panel implements LogoPanel {
	readonly root: HTMLElement;
	private src: Source | null = null;
	private originalUrl: string | null = null;
	private mark: Mark | null = null;
	private circle: CircleColor | null = null;
	private result: LogoResult | null = null;
	private opts: CleanOptions = { remove: true, tolerance: 40, badge: false };
	private run = 0; // the latest load or cleanup
	private paintRun = 0; // the latest circle; a color change must not cancel a load
	private sliderTimer = 0;
	private readonly file = h('input', 's-hidden');
	private readonly orig = figure('Original');
	private readonly clean = figure('Cleaned up');
	private readonly remove = toggle('Remove background', (on) => this.change({ remove: on }));
	private readonly slider = h('input', 's-slider');
	private readonly msg = h('div', 's-msgs');

	constructor(private readonly info: TeamDraft['info'], private readonly events: LogoEvents) {
		this.file.type = 'file';
		this.file.accept = ACCEPT;
		this.file.addEventListener('change', () => this.pickFrom(this.file.files));
		this.setupSlider();
		const pick = btn('Choose logo file', () => this.file.click(), 's-primary');
		const none = btn('No logo', () => this.clear());
		const strength = h('label', 's-inline', 'Strength', this.slider);
		this.root = h('div', 's-logo', this.file, h('div', 's-figs', this.orig.root, this.clean.root),
			h('div', 's-row', pick, none), h('div', 's-row', this.remove.root, strength), this.msg);
		this.dropTarget();
		this.renderControls();
	}

	private setupSlider(): void {
		Object.assign(this.slider, { type: 'range', min: '20', max: '80', step: '1', value: '40' });
		this.slider.addEventListener('input', () => {
			window.clearTimeout(this.sliderTimer);
			this.sliderTimer = window.setTimeout(() => this.change({ tolerance: Number(this.slider.value) }), SLIDER_MS);
		});
	}

	private dropTarget(): void {
		this.root.addEventListener('dragover', (e) => e.preventDefault());
		this.root.addEventListener('drop', (e) => {
			e.preventDefault();
			this.pickFrom(e.dataTransfer?.files ?? null);
		});
	}

	private pickFrom(files: FileList | null): void {
		const f = files?.[0];
		this.file.value = '';
		if (f) void this.load(f);
	}

	load(f: File): Promise<boolean> {
		return logoJobs.track(this.read(f));
	}

	private async read(f: File): Promise<boolean> {
		const run = ++this.run;
		try {
			const d = await decodeFile(f);
			if (run !== this.run) {
				URL.revokeObjectURL(d.originalUrl);
				return true;
			}
			this.setOriginal(d.originalUrl);
			const bg = classify(d.img);
			this.src = { img: d.img, bg, svg: d.svg };
			this.opts = { remove: defaultRemove(bg.kind), tolerance: 40, badge: false };
			this.slider.value = '40';
			return await this.process();
		} catch {
			if (run !== this.run) return true;
			this.show('This file could not be read. Use a PNG, JPG, WebP or SVG file.', 'error');
			return false;
		}
	}

	private setOriginal(url: string | null): void {
		if (this.originalUrl && this.originalUrl !== this.result?.url) URL.revokeObjectURL(this.originalUrl);
		this.originalUrl = url;
		setSrc(this.orig.img, url);
	}

	private change(o: Partial<CleanOptions>): void {
		this.opts = { ...this.opts, ...o };
		void logoJobs.track(this.process());
	}

	// false when the cleanup failed; a newer load or cleanup takes over from this one
	private async process(): Promise<boolean> {
		this.renderControls();
		if (!this.src) return true;
		const run = ++this.run;
		try {
			const pixels = cleanLogo(this.src.img, this.src.bg, this.opts);
			const light = isMostlyLight(pixels);
			const png = light ? await toPng(pixels) : null;
			revoke(png);
			if (run !== this.run) return true;
			this.mark = { pixels, light, png: png?.bytes };
			this.events.onMark(pixels);
			await this.paint();
			return true;
		} catch {
			if (run !== this.run) return true;
			this.show('The logo could not be cleaned up. Try a different file.', 'error');
			return false;
		}
	}

	private async paint(): Promise<void> {
		if (!this.mark) return;
		const run = ++this.paintRun;
		const { pixels, light, png } = this.mark;
		this.circle = circleFor(light, this.info);
		const r = await toPng(paintCircle(pixels, toRgb(this.circle.color)));
		if (run !== this.paintRun) return revoke(r);
		this.setResult({ ...r, mark: png });
		this.renderControls();
	}

	recolor(): void {
		if (!this.mark?.light || circleFor(true, this.info).color === this.circle?.color) return;
		void logoJobs.track(this.repaint());
	}

	private async repaint(): Promise<boolean> {
		const run = this.run;
		try {
			await this.paint();
			return true;
		} catch {
			if (run !== this.run) return true;
			this.show('The circle behind the logo could not be painted. Try a different file.', 'error');
			return false;
		}
	}

	private setResult(r: LogoResult | null): void {
		const old = this.result;
		this.result = r;
		setSrc(this.clean.img, r?.url ?? null);
		this.events.onLogo(r);
		if (old && old.url !== this.originalUrl) revoke(old);
	}

	// a ready PNG: shown as both original and cleaned, nothing to adjust
	setPrepared(r: LogoResult | null): void {
		this.run++;
		this.paintRun++;
		this.src = null;
		this.mark = null;
		this.setOriginal(null);
		setSrc(this.orig.img, r?.url ?? null);
		this.events.onMark(null);
		this.setResult(r);
		this.renderControls();
	}

	private clear(): void {
		this.setPrepared(null);
	}

	private renderControls(): void {
		// a busy background can still be removed by hand; it starts off
		const removable = Boolean(this.src?.bg.color);
		this.remove.set(removable ? this.opts.remove : false, !removable);
		this.slider.disabled = !removable || !this.opts.remove;
		this.msg.replaceChildren(...this.messages());
	}

	private messages(): HTMLElement[] {
		const s = this.src;
		if (!s) return this.result ? [] : [note('No logo: the bug shows a circle in the team color with the short name.')];
		const out: HTMLElement[] = [];
		if (s.bg.kind === 'transparent') out.push(note('This logo already has a transparent background.'));
		if (s.bg.kind === 'busy') out.push(this.busyMessage());
		if (this.circle?.reads === false) out.push(note('This logo is mostly white and will be hard to see on its circle. Pick a darker accent color.', 'warn'));
		if (!s.svg && isSmall(s.img)) out.push(note(`This logo is small (${s.img.width} x ${s.img.height} pixels) and may look soft on air. A larger file will look sharper.`, 'warn'));
		return out;
	}

	private busyMessage(): HTMLElement {
		if (this.opts.badge) return note('Shown as a square badge with rounded corners.');
		return note('This logo has a busy background (a photo or gradient), so it cannot be removed cleanly.', 'warn',
			btn('Use a different file', () => this.file.click()), btn('Keep as a badge', () => this.change({ badge: true })));
	}

	stamp(): number {
		return this.run;
	}

	show(text: string, tone: Tone): void {
		this.msg.replaceChildren(note(text, tone));
	}
}

export function logoPanel(info: TeamDraft['info'], events: LogoEvents): LogoPanel {
	return new Panel(info, events);
}
