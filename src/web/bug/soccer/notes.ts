import { NEUTRAL_COLORS } from '../../../shared/constants';
import type { CardKind, SoccerState, Team } from '../../../shared/types';
import { Timers, must } from '../anim';
import { type BarColors, NoteBar } from '../notebar';
import { noteSide } from '../sides';
import type { SoccerDesignSpec } from './designs';

export interface SoccerNote {
	text: string;
	team: Team | null;
	glyph: CardKind | null;
}

export interface FollowUp {
	text: string;
	team: Team | null;
}

// strip and note bar text, with a drawn card glyph in front for card messages
function fillText(el: HTMLElement, n: SoccerNote): void {
	el.replaceChildren();
	if (n.glyph) el.append(Object.assign(document.createElement('i'), { className: `card-g ${n.glyph}` }));
	el.append(n.text);
}

// C's note bar and B's strip; the hub owns when the operator's note hides
export class SoccerNotes {
	state: SoccerState | null = null;
	entering = true; // no note until the bug has entered or been shown
	posted = 0; // event messages so far; a follow-up belongs to its own message and is not counted
	private temp: SoccerNote | null = null;
	private readonly bar: NoteBar | null;

	constructor(private readonly root: HTMLElement, private readonly d: SoccerDesignSpec, private readonly timers: Timers) {
		this.bar = d.noteBar ? new NoteBar(root, d.noteBar) : null;
	}

	// short-lived message (goal, card, final), optionally followed by one more; then the operator's note comes back
	event(text: string, team: Team | null, ms: number, glyph: CardKind | null = null, then: FollowUp | null = null): void {
		this.posted++;
		this.show({ text, team, glyph }, ms, then);
	}

	private show(n: SoccerNote, ms: number, then: FollowUp | null): void {
		this.temp = n;
		this.timers.set('temp', () => {
			if (then) return this.show({ ...then, glyph: null }, ms, null);
			this.temp = null;
			this.sync();
		}, ms);
		this.sync();
	}

	// drops the message and its follow-up; the operator's note comes back if one is up (exit, corrections)
	reset(): void {
		this.temp = null;
		this.timers.clear('temp');
		this.sync();
	}

	sync(): void {
		const live = Boolean(this.state?.visible) && !this.entering;
		const n = live ? this.content() : null;
		if (this.bar) this.setBar(this.bar, n);
		else this.setStrip(n);
	}

	private content(): SoccerNote | null {
		if (this.temp) return this.temp;
		const n = this.state?.note;
		if (!n || n.until === null || !n.text.trim()) return null;
		return { text: n.text.trim().toUpperCase(), team: n.team === 'none' ? null : n.team, glyph: null };
	}

	private colors(team: Team | null): BarColors {
		return team && this.state ? this.state.teams[team] : NEUTRAL_COLORS;
	}

	private setBar(bar: NoteBar, n: SoccerNote | null): void {
		bar.set(n && {
			key: `${n.text}|${n.team}|${n.glyph}`, side: noteSide(this.d.id, n.team), colors: this.colors(n.team),
			fill: (txt) => fillText(txt, n),
		});
	}

	// B's strip under the box: white for a plain note, the team's colors for anything about a team
	private setStrip(n: SoccerNote | null): void {
		const strip = must(this.d.strip ?? '', this.root);
		if (!n) return void strip.classList.remove('on');
		fillText(must('.txt', strip), n);
		strip.classList.toggle('team', Boolean(n.team));
		const t = this.colors(n.team);
		strip.style.setProperty('--sc', t.color);
		strip.style.setProperty('--sd', t.dark);
		strip.classList.add('on');
	}
}
