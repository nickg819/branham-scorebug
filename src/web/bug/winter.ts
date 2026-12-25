import { all } from './anim';
import { frostLayer, frostedEnd, frostedLogo } from './frost';
import { type Flake, type Panel, fall, flakeAlpha, flakeX, makeFlakes } from './snow';

// The winter theme: falling snow in each team's plate or row, and frosted logos. It goes over any sport's bug and
// changes nothing in it. The snow is drawn on a canvas because the bug cancels every CSS animation on each entrance.

const PANELS = '.c-plate, .b-row';
const FRAME_MS = 30; // about 30 pictures a second; the flakes are too slow to need more
const isOuterRight = (el: HTMLElement): boolean => el.matches('.c-plate.right');

class SnowPanel {
	readonly canvas = Object.assign(document.createElement('canvas'), { className: 'snow' });
	private readonly g = this.canvas.getContext('2d');
	private panel: Panel = { w: 0, h: 0, outer: 'left' };
	private flakes: Flake[] = [];
	private frost: HTMLCanvasElement | null = null;

	constructor(private readonly host: HTMLElement) {
		host.prepend(this.canvas);
	}

	// a row changes height in a soccer shootout, so the size is checked on every frame
	private fit(): void {
		const { offsetWidth: w, offsetHeight: h } = this.canvas;
		if (w === this.panel.w && h === this.panel.h) return;
		this.panel = { w, h, outer: isOuterRight(this.host) ? 'right' : 'left' };
		const scale = window.devicePixelRatio || 1;
		Object.assign(this.canvas, { width: w * scale, height: h * scale });
		this.g?.scale(scale, scale);
		this.flakes = makeFlakes(this.panel, Math.random);
		this.frost = w && h ? frostedEnd(this.panel, scale) : null;
	}

	draw(seconds: number): void {
		this.fit();
		const { g, panel: p } = this;
		if (!g || !this.frost) return;
		fall(this.flakes, p, seconds, Math.random);
		g.clearRect(0, 0, p.w, p.h);
		g.drawImage(this.frost, 0, 0, p.w, p.h);
		g.fillStyle = '#fff';
		for (const f of this.flakes) {
			g.globalAlpha = flakeAlpha(f, p);
			g.beginPath();
			g.arc(flakeX(f), f.y, f.r, 0, Math.PI * 2);
			g.fill();
		}
		g.globalAlpha = 1;
	}
}

// swaps logo pictures for frosted copies, and back; data-plain keeps each picture's own address
class LogoFrost {
	private readonly made = new Map<string, string>(); // a frosted copy for each address, so a callout's logo has it at once

	frost(root: HTMLElement): void {
		root.querySelectorAll<HTMLImageElement>('img.logo').forEach((img) => this.frostOne(img));
	}

	private frostOne(img: HTMLImageElement): void {
		if (img.dataset.plain) return;
		const src = img.src;
		const ready = this.made.get(src);
		if (!ready && !(img.complete && img.naturalWidth)) {
			img.addEventListener('load', () => { if (img.closest('.winter')) this.frostOne(img); }, { once: true });
			return;
		}
		const frosted = ready ?? frostedLogo(img);
		this.made.set(src, frosted);
		img.dataset.plain = src;
		img.src = frosted;
	}

	restore(root: HTMLElement): void {
		root.querySelectorAll<HTMLImageElement>('img.logo[data-plain]').forEach((img) => {
			img.src = img.dataset.plain ?? '';
			delete img.dataset.plain;
		});
		this.made.clear();
	}
}

export class WinterTheme {
	private root: HTMLElement | null = null;
	private panels: SnowPanel[] = [];
	private readonly logos = new LogoFrost();
	// new teams and score messages bring new logos; the clock only brings new text
	private readonly watcher = new MutationObserver((changes) => {
		const added = changes.some((c) => Array.from(c.addedNodes).some((n) => n instanceof HTMLElement));
		if (added && this.root) this.logos.frost(this.root);
	});
	private frame = 0;
	private last = 0;

	// the bug to dress, or null for the regular look; the same bug again changes nothing
	apply(root: HTMLElement | null): void {
		if (root === this.root) return;
		this.undress();
		if (root) this.dress(root);
	}

	private dress(root: HTMLElement): void {
		this.root = root;
		root.classList.add('winter');
		root.style.setProperty('--frost', `url(${frostLayer()})`);
		this.panels = all(PANELS, root).map((el) => new SnowPanel(el));
		this.logos.frost(root);
		this.watcher.observe(root, { childList: true, subtree: true });
		this.last = performance.now();
		this.frame = requestAnimationFrame(this.step);
	}

	private undress(): void {
		if (!this.root) return;
		cancelAnimationFrame(this.frame);
		this.watcher.disconnect();
		this.logos.restore(this.root);
		this.panels.forEach((p) => p.canvas.remove());
		this.panels = [];
		this.root.classList.remove('winter');
		this.root.style.removeProperty('--frost');
		this.root = null;
	}

	private readonly step = (at: number): void => {
		this.frame = requestAnimationFrame(this.step);
		if (at - this.last < FRAME_MS || this.root?.style.visibility === 'hidden') return;
		this.panels.forEach((p) => p.draw((at - this.last) / 1000));
		this.last = at;
	};
}
