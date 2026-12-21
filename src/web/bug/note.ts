import { NEUTRAL_COLORS } from '../../shared/constants';
import type { BasketballState, Team } from '../../shared/types';
import { Timers, must } from './anim';
import type { DesignSpec } from './designs';
import { NoteBar } from './notebar';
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
	private readonly bar: NoteBar | null;

	constructor(private readonly root: HTMLElement, private readonly d: DesignSpec, private readonly timers: Timers) {
		this.bar = d.noteBar ? new NoteBar(root, d.noteBar) : null;
	}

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
		if (this.bar) this.setBar(this.bar, c);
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

	private setBar(bar: NoteBar, c: NoteContent | null): void {
		bar.set(c && {
			key: `${c.text}|${c.team}`, side: noteSide(this.d.id, c.team), colors: this.colors(c.team),
			fill: (txt) => { txt.textContent = c.text; },
		});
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
