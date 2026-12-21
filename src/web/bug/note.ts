import { NEUTRAL_COLORS } from '../../shared/constants';
import type { BasketballState, Team } from '../../shared/types';
import { Timers, anim, must } from './anim';
import type { DesignSpec } from './designs';
import { noteSide } from './sides';

export interface NoteContent {
	text: string;
	team: Team | null;
}

// note bar (C), info strip (B) and event cell (C); the hub owns when the operator's note hides
export class Notes {
	state: BasketballState | null = null;
	entering = true; // no note until the bug has entered or been shown
	private temp: NoteContent | null = null;
	private barKey: string | null = null;
	private sweepOut: Animation | null = null;

	constructor(private readonly root: HTMLElement, private readonly d: DesignSpec, private readonly timers: Timers) {}

	// short-lived message (foul, timeout); when it expires the operator's note comes back, if one is up
	event(text: string, team: Team | null, ms: number): void {
		this.temp = { text, team };
		this.timers.set('temp', () => {
			this.temp = null;
			this.sync();
		}, ms);
		this.sync();
	}

	// drops messages and banners, then hides the bar (exit)
	reset(): void {
		this.temp = null;
		this.timers.clear('temp');
		this.showStrip(null);
		this.showEvent(null);
		this.sync();
	}

	sync(): void {
		const live = Boolean(this.state?.visible) && !this.entering;
		const c = live ? this.content() : null;
		if (this.d.noteBar) this.setBar(c);
		else this.setStripNote(c);
	}

	private content(): NoteContent | null {
		if (this.temp) return this.temp;
		const n = this.state?.note;
		if (!n || n.until === null || !n.text.trim()) return null;
		return { text: n.text.trim().toUpperCase(), team: n.team === 'none' ? null : n.team };
	}

	private colors(team: Team | null): { color: string; dark: string; accent: string } {
		return team && this.state ? this.state.teams[team] : NEUTRAL_COLORS;
	}

	private setBar(c: NoteContent | null): void {
		if (!c) return this.hideBar();
		const key = `${c.text}|${c.team}`;
		if (key === this.barKey) return;
		this.sweepOut?.cancel();
		const bar = must(this.d.noteBar ?? '', this.root);
		const wasUp = this.root.classList.contains('note-up');
		this.barKey = key;
		bar.dataset.side = noteSide(this.d.id, c.team);
		const t = this.colors(c.team);
		bar.style.setProperty('--nc', t.color);
		bar.style.setProperty('--ncd', t.dark);
		bar.style.setProperty('--nca', t.accent);
		must('.txt', bar).textContent = c.text;
		this.root.classList.add('note-up');
		// color sweeps in from the team's side and fades to black across the bar
		anim(must('.sweep', bar), [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 360, delay: wasUp ? 0 : 450, easing: 'ease-in-out' });
		if (wasUp) anim(must('.txt', bar), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: 'ease-in-out' });
	}

	private hideBar(): void {
		if (this.barKey) {
			const sweep = must(`${this.d.noteBar} .sweep`, this.root);
			this.sweepOut = sweep.animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: 360, easing: 'ease-in-out', fill: 'forwards' });
		}
		this.barKey = null;
		this.root.classList.remove('note-up');
	}

	private fillStrip(text: string, team: Team | null): HTMLElement {
		const strip = must(this.d.strip, this.root);
		must('.txt', strip).textContent = text;
		const dot = strip.querySelector<HTMLElement>('.dot');
		if (dot) dot.style.background = team ? this.colors(team).color : 'var(--ink)';
		strip.classList.add('on');
		return strip;
	}

	private setStripNote(c: NoteContent | null): void {
		this.timers.clear('strip');
		if (c) this.fillStrip(c.text, c.team);
		else must(this.d.strip, this.root).classList.remove('on');
	}

	// label in the cell above the clock block; only one of event cell and banner shows at a time
	showEvent(text: string | null, team: Team | null = null, ms = 0): void {
		if (!this.d.eventCell) return;
		const cell = must(this.d.eventCell, this.root);
		this.timers.clear('event');
		if (!text) return void cell.classList.remove('on');
		this.showStrip(null);
		must('.txt', cell).textContent = text;
		const t = this.colors(team);
		cell.style.setProperty('--ev', t.color);
		cell.style.setProperty('--ev-accent', t.accent);
		cell.classList.add('on');
		this.timers.set('event', () => cell.classList.remove('on'), ms);
	}

	// period banner (C) or strip message (B); ms 0 keeps it up until cleared
	showStrip(text: string | null, team: Team | null = null, ms = 0): void {
		this.timers.clear('strip');
		if (!text) {
			must(this.d.strip, this.root).classList.remove('on');
			if (!this.d.noteBar) this.sync();
			return;
		}
		this.showEvent(null);
		this.fillStrip(text, team);
		if (ms) this.timers.set('strip', () => this.showStrip(null), ms);
	}
}
