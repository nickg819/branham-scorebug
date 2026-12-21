import { NEUTRAL_COLORS } from '../../shared/constants';
import type { CoreState, Glyph, StripText, Team } from '../../shared/types';
import { Timers, must } from './anim';
import type { BugSpec } from './base';
import { type BarColors, NoteBar } from './notebar';
import { noteSide } from './sides';

const GLYPH_CLASS: Record<Glyph, string> = { yellow: 'card-g yellow', red: 'card-g red', second: 'card-g second', flag: 'flag-g' };

// strip and note bar text, with a drawn glyph in front for each symbol
function fillText(el: HTMLElement, n: StripText): void {
	el.replaceChildren();
	n.glyphs.forEach((g) => el.append(Object.assign(document.createElement('i'), { className: GLYPH_CLASS[g] })));
	el.append(n.text);
}

// C's note bar and B's strip; the hub owns when the operator's note hides
export class StripNotes {
	state: CoreState | null = null;
	entering = true; // no note until the bug has entered or been shown
	posted = 0; // event messages so far; a follow-up belongs to its own message and is not counted
	private temp: StripText | null = null;
	private readonly bar: NoteBar | null;

	constructor(private readonly root: HTMLElement, private readonly spec: Pick<BugSpec, 'id' | 'strip' | 'noteBar'>, private readonly timers: Timers) {
		this.bar = spec.noteBar ? new NoteBar(root, spec.noteBar) : null;
	}

	// short-lived message (goal, card, final), optionally followed by one more; then the operator's note comes back
	event(note: StripText, ms: number, then: StripText | null = null): void {
		this.posted++;
		this.show(note, ms, then);
	}

	private show(n: StripText, ms: number, then: StripText | null): void {
		this.temp = n;
		this.timers.set('temp', () => {
			if (then) return this.show(then, ms, null);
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

	private content(): StripText | null {
		if (this.temp) return this.temp;
		const n = this.state?.note;
		if (!n || n.until === null || !n.text.trim()) return null;
		return { text: n.text.trim().toUpperCase(), team: n.team === 'none' ? null : n.team, glyphs: [] };
	}

	private colors(team: Team | null): BarColors {
		return team && this.state ? this.state.teams[team] : NEUTRAL_COLORS;
	}

	private setBar(bar: NoteBar, n: StripText | null): void {
		bar.set(n && {
			key: `${n.text}|${n.team}|${n.glyphs.join()}`, side: noteSide(this.spec.id, n.team), colors: this.colors(n.team),
			fill: (txt) => fillText(txt, n),
		});
	}

	// B's strip under the box: white for a plain note, the team's colors for anything about a team
	private setStrip(n: StripText | null): void {
		const strip = must(this.spec.strip ?? '', this.root);
		if (!n) return void strip.classList.remove('on');
		fillText(must('.txt', strip), n);
		strip.classList.toggle('team', Boolean(n.team));
		const t = this.colors(n.team);
		strip.style.setProperty('--sc', t.color);
		strip.style.setProperty('--sd', t.dark);
		strip.classList.add('on');
	}
}
