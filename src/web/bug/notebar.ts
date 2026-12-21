import { anim, must } from './anim';
import type { Side } from './sides';

export interface BarColors {
	color: string;
	dark: string;
	accent: string;
}

// key decides whether the bar shows something new; fill writes the text cell
export interface BarNote {
	key: string;
	side: Side | 'none';
	colors: BarColors;
	fill(txt: HTMLElement): void;
}

// C's note bar, shared by both sports: color sweeps in from the team's side and fades to black across the bar
export class NoteBar {
	private key: string | null = null;
	private sweepOut: Animation | null = null;

	constructor(private readonly root: HTMLElement, private readonly sel: string) {}

	set(n: BarNote | null): void {
		if (!n) return this.hide();
		if (n.key === this.key) return;
		this.sweepOut?.cancel();
		const bar = must(this.sel, this.root);
		const wasUp = this.root.classList.contains('note-up');
		this.key = n.key;
		bar.dataset.side = n.side;
		bar.style.setProperty('--nc', n.colors.color);
		bar.style.setProperty('--ncd', n.colors.dark);
		bar.style.setProperty('--nca', n.colors.accent);
		n.fill(must('.txt', bar));
		this.root.classList.add('note-up');
		anim(must('.sweep', bar), [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 360, delay: wasUp ? 0 : 450, easing: 'ease-in-out' });
		if (wasUp) anim(must('.txt', bar), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: 'ease-in-out' });
	}

	private hide(): void {
		if (this.key) {
			const sweep = must(`${this.sel} .sweep`, this.root);
			this.sweepOut = sweep.animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: 360, easing: 'ease-in-out', fill: 'forwards' });
		}
		this.key = null;
		this.root.classList.remove('note-up');
	}
}
