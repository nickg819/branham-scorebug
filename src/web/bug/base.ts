import type { CoreState, Design, GameEvent, GameState, Sport, Team, TeamInfo } from '../../shared/types';
import { BACK, Held, Timers, all, anim, must, quiet } from './anim';
import type { ScoreBug } from './bug';
import { countUp, stopCount } from './fit';
import { logoEl } from './markup';
import { TEAM_ORDER, nameIn } from './sides';
import { StripNotes } from './strip-notes';
import { mountCallout } from './callout-name';
import { type CalloutTiming, buildWordCallout, playWordCallout } from './word-callout';

// what a design hands the shell: where the callout and notes go, and how the bug comes and goes
export interface BugSpec {
	id: Design;
	calloutHost: string;
	strip: string | null;
	noteBar: string | null;
	enter(root: HTMLElement): void;
	exit(root: HTMLElement): Animation;
}

export interface BugParts {
	spec: BugSpec;
	skeleton: string;
	cls: string; // the sport's class on the root, so its stylesheet can scope to it
}

// what a callout's landing does to a score; defaults are the 750 ms count-up with a 1.35 punch
export interface ScoreLanding {
	el: HTMLElement; // the number that punches (a score cell, or a sets-won cell)
	flash?: Element | null; // a team color wash that fades out
	count?: { from: number; to: number }; // omit for a cell that does not count up
	punch?: number;
	ms?: number;
}

// runs as the callout starts to wipe off; fresh is false when a card or FINAL was posted since the callout began
export type Landing = (fresh: boolean) => void;

const ENTER_MS = 1300; // the note bar waits until the entrance has played out

// the shell every sport's bug shares: entrance, exit, teams and logos, notes, the word callout
export abstract class BugBase<S extends CoreState> implements ScoreBug {
	abstract readonly sport: Sport;
	readonly design: Design;
	protected readonly timers = new Timers();
	protected readonly notes: StripNotes;
	protected s: S | null = null;
	private teamsKey = '';
	private noteKey = '';
	private logoVersion = '';
	private live = false;
	private readonly leaving = new Held();
	private landing = false;

	constructor(readonly root: HTMLElement, design: Design, private readonly parts: BugParts) {
		this.design = design;
		root.className = `bug ${parts.cls} ${design}`;
		root.innerHTML = parts.skeleton;
		this.notes = new StripNotes(root, parts.spec, this.timers);
	}

	protected get state(): S {
		if (!this.s) throw new Error('scorebug: bug used before render');
		return this.s;
	}

	protected teamEl(team: Team, sel: string): HTMLElement {
		return must(`[data-team="${team}"] ${sel}`, this.root);
	}

	// the team's name as the bug writes it
	protected nameFor(t: TeamInfo): string {
		return nameIn(this.design, t);
	}

	// takes the state: teams and logos when they change, the note bar when the operator's note changes
	protected begin(s: S): void {
		this.hold(s);
		this.applyTeams(s.teams);
		const noteKey = `${s.note.until !== null}|${s.note.text}|${s.note.team}`;
		if (noteKey !== this.noteKey) this.notes.sync();
		this.noteKey = noteKey;
	}

	// state that came with an event, already rendered
	protected hold(s: S): void {
		this.s = s;
		this.notes.state = s;
	}

	// names, logos and team colors; only when the teams change (a new game pack)
	private applyTeams(teams: Record<Team, TeamInfo>): void {
		const key = JSON.stringify(teams);
		if (key === this.teamsKey) return;
		this.teamsKey = key;
		this.logoVersion = String(Date.now());
		TEAM_ORDER.forEach((team) => {
			const t = teams[team];
			this.root.style.setProperty(`--${team}`, t.color);
			this.root.style.setProperty(`--${team}-dark`, t.dark);
			this.teamEl(team, '.name').textContent = this.nameFor(t);
			this.teamEl(team, '.logo').replaceWith(logoEl(t, this.logoVersion));
		});
		this.fitNames();
		void document.fonts.ready.then(() => this.fitNames());
	}

	// stops any count-up on the score and shows n
	protected writeScore(team: Team, n: number): void {
		const el = this.teamEl(team, '.score');
		stopCount(el);
		el.textContent = String(n);
	}

	// the callout takes the bug for timing.ms; the team name under the word is always white.
	// landing runs once, as the wipe-off starts, unless the callout is cleared or replaced first
	protected wordCallout(team: Team, word: string, who: string, timing: CalloutTiming, landing?: Landing): void {
		this.clearCallout();
		this.root.classList.add('callout-up');
		const wipeAt = timing.ms - timing.wipeMs;
		this.timers.set('callout', () => this.root.classList.remove('callout-up'), wipeAt);
		if (landing) this.armLanding(landing, wipeAt);
		const t = this.state.teams[team];
		const c = buildWordCallout(t, logoEl(t, this.logoVersion), word, who);
		mountCallout(must(this.parts.spec.calloutHost, this.root), c, t);
		playWordCallout(c, timing);
	}

	private armLanding(landing: Landing, ms: number): void {
		const { posted } = this.notes;
		this.landing = true;
		this.timers.set('land', () => {
			this.landing = false;
			landing(this.notes.posted === posted);
		}, ms);
	}

	// true while a landing waits for its callout to wipe off
	protected get landingPending(): boolean {
		return this.landing;
	}

	// cancels a waiting landing; a sport extends this to show the scores as they stand
	protected clearCallout(): void {
		this.timers.clear('land');
		this.landing = false;
		this.timers.clear('callout');
		this.root.classList.remove('callout-up');
		this.root.querySelector('.callout')?.remove();
	}

	// the score effect a callout lands with: count up, punch, flash
	protected landScore({ el, flash, count, punch = 1.35, ms = 750 }: ScoreLanding): void {
		if (count) countUp(el, count.from, count.to, ms);
		anim(el, [{ transform: `scale(${punch})` }, { transform: 'none' }], { duration: ms, easing: BACK });
		flash?.animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 1000, easing: 'ease-out' });
	}

	protected popLogos(): void {
		all('.logo', this.root).forEach((logo, i) => anim(logo, [
			{ transform: 'scale(0) rotate(-14deg)' }, { transform: 'scale(1.15) rotate(3deg)', offset: 0.7 }, { transform: 'none' },
		], { duration: 520, delay: 520 + i * 110, easing: 'ease-out' }));
	}

	// each team's score counts up from 0
	protected countScores(read: (team: Team) => number): void {
		TEAM_ORDER.forEach((team, i) => countUp(this.teamEl(team, '.score'), 0, read(team), 800, 600 + i * 100));
	}

	protected abstract fitNames(): void;
	protected abstract popIn(): void;
	abstract render(s: GameState, now: number): void;
	abstract tick(now: number): void;
	abstract play(e: GameEvent, s: GameState): void;

	private cancelAnimations(): void {
		this.leaving.cancel();
		this.root.getAnimations({ subtree: true }).forEach((a) => a.cancel());
	}

	// stops whatever is playing and puts the bug on screen
	private reveal(): void {
		this.cancelAnimations();
		this.clearCallout();
		this.root.style.visibility = 'visible';
		this.live = true;
	}

	// true from enter() or show() until exit(); an entrance in progress counts as on screen
	get onScreen(): boolean {
		return this.live;
	}

	// visible with no animation (design swap, static preview)
	show(): void {
		this.reveal();
		this.timers.clear('enter');
		this.notes.entering = false;
		this.notes.sync();
	}

	enter(): void {
		this.reveal();
		this.parts.spec.enter(this.root);
		this.popIn();
		this.notes.entering = true;
		this.notes.sync();
		this.timers.set('enter', () => {
			this.notes.entering = false;
			this.notes.sync();
		}, ENTER_MS);
	}

	shine(delay = 0): void {
		all('.fx .shine', this.root).forEach((s, i) => anim(s, [{ transform: 'translateX(-120%)' }, { transform: 'translateX(320%)' }],
			{ duration: 900, delay: delay + i * 120, easing: 'ease-in-out' }));
	}

	exit(): void {
		this.live = false;
		this.clearCallout();
		this.notes.reset();
		const out = this.parts.spec.exit(this.root);
		this.leaving.keep(this.root);
		quiet(out.finished.then(() => {
			if (!this.s?.visible) this.root.style.visibility = 'hidden';
		}));
	}

	destroy(): void {
		this.timers.clearAll();
		this.cancelAnimations();
		this.root.remove();
	}
}
