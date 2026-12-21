import { K_MS } from '../../../shared/baseball/constants';
import { batting, runs } from '../../../shared/baseball/rules';
import type { BaseballState } from '../../../shared/baseball/types';
import { stateBlock } from '../../../shared/baseball/view';
import { NOTE_UP_MS } from '../../../shared/constants';
import type { Design, GameEvent, GameState, StripText, Team, TeamInfo } from '../../../shared/types';
import { BACK, all, anim, must } from '../anim';
import { BugBase } from '../base';
import type { BugFactory } from '../bug';
import { fitText } from '../fit';
import { TEAM_ORDER } from '../sides';
import { BASEBALL_DESIGNS, type BaseballDesignSpec } from './designs';
import { HR_TIMING, flipHalf, isCorrection, lineWait, settleHalf, stampK } from './events';
import { BASEBALL_SKELETON, lineKey, lineTable } from './markup';

type Runs = Extract<GameEvent, { type: 'runs' | 'homer' }>;
type Homer = Extract<GameEvent, { type: 'homer' }>;

const POP: Keyframe[] = [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'none' }];
// the bases are squares turned 45 degrees
const BASE_POP: Keyframe[] = [
	{ transform: 'rotate(45deg) scale(0)' }, { transform: 'rotate(45deg) scale(1.35)', offset: 0.6 }, { transform: 'rotate(45deg)' },
];
const MARKER_MS = 320;
const NAME_MIN = 19; // only typed-in names longer than any listed school shrink

// one baseball or softball bug on screen, drawn from BaseballState; no network here
export class BaseballBug extends BugBase<BaseballState> {
	readonly sport = 'baseball';
	private readonly d: BaseballDesignSpec;
	private shown: Partial<Record<Team, number>> = {};
	private lineShown = '';
	private breakAnims: Animation[] = []; // the K stamp and the MID or END rise

	constructor(root: HTMLElement, design: Design) {
		const spec = BASEBALL_DESIGNS[design];
		super(root, design, { spec, skeleton: BASEBALL_SKELETON[design], cls: 'baseball' });
		this.d = spec;
	}

	// B shows short names in a box that grows to hold them
	protected override nameFor(t: TeamInfo): string {
		return this.design === 'b' ? t.short : t.name;
	}

	render(s: GameState, now: number): void {
		if (s.sport !== 'baseball') return;
		const corrected = isCorrection(this.s, s);
		if (this.s?.phase === 'break' && s.phase !== 'break') this.dropBreak();
		this.begin(s);
		if (corrected) this.notes.reset();
		this.root.classList.toggle('soft', s.rules.mode === 'softball');
		this.renderBlock(s);
		TEAM_ORDER.forEach((team) => this.renderTeam(s, team));
		this.renderLine(s, now);
	}

	// no clock
	tick(): void {}

	private text(sel: string, text: string): void {
		must(sel, this.root).textContent = text;
	}

	// inning, diamond, outs and count, or FINAL over them
	private renderBlock(s: BaseballState): void {
		const v = stateBlock(s);
		const brk = s.phase === 'break';
		const [balls, strikes] = v.count.split('-');
		const gs = must('.gs', this.root);
		gs.classList.toggle('final', v.final);
		gs.classList.toggle('brk', brk);
		must('.inn', gs).classList.toggle('down', v.arrow === 'down');
		this.text('.lab', brk ? v.inn.split(' ')[0] : '');
		this.text('.inum', String(s.inning));
		this.text('.ftxt', v.final ? v.inn : '');
		this.text('.bl', balls);
		this.text('.st', strikes);
		all('.dia i', gs).forEach((b) => this.flip(b, v.bases[Number(b.dataset.base) - 1], BASE_POP));
		all('.outs i', gs).forEach((o, i) => this.flip(o, v.outs[i], POP));
	}

	private renderTeam(s: BaseballState, team: Team): void {
		const n = runs(s, team);
		if (this.shown[team] !== n) {
			if (this.landingPending) this.clearCallout(); // a run change under the callout ends it; a new home run plays its own
			this.writeScore(team, n);
		}
		this.shown[team] = n;
		this.flip(this.teamEl(team, '.bat'), s.phase === 'play' && batting(s) === team, POP);
	}

	// up at once, or once the K stamp is over; a wait is dropped when the line score goes off or the bug leaves
	private renderLine(s: BaseballState, now: number): void {
		const key = lineKey(s);
		if (key !== this.lineShown) must('.lsw', this.root).replaceChildren(lineTable(s));
		this.lineShown = key;
		const { classList } = must(this.d.lineHost, this.root);
		const on = s.line.on && s.visible;
		const wait = lineWait(s.line, now);
		this.timers.clear('line');
		if (on && wait > 0 && !classList.contains('on')) this.timers.set('line', () => classList.add('on'), wait);
		else classList.toggle('on', on);
	}

	private dropBreak(): void {
		this.breakAnims.forEach((a) => a.cancel());
		this.breakAnims = [];
	}

	// turns a marker on or off; one that comes on while the bug is on screen pops in
	private flip(el: HTMLElement, on: boolean, frames: Keyframe[]): void {
		if (el.classList.contains('on') === on) return;
		el.classList.toggle('on', on);
		if (on && this.onScreen) anim(el, frames, { duration: MARKER_MS, easing: BACK });
	}

	// C plate names shrink to fit
	protected fitNames(): void {
		all('.c-plate .name', this.root).forEach((el) => fitText(el, NAME_MIN));
	}

	// logos, runners, outs and the bat marker pop in, the runs count up, then one shine
	protected popIn(): void {
		this.popLogos();
		all('.dia i.on', this.root).forEach((b, i) => anim(b, BASE_POP, { duration: 300, delay: 760 + i * 70 }));
		all('.outs i.on, .bat.on', this.root).forEach((m, i) => anim(m, POP, { duration: 260, delay: 820 + i * 70 }));
		this.countScores((team) => runs(this.state, team));
		this.shine(1100);
	}

	// one-off animation for a hub event; s is the state that came with it (already rendered)
	play(e: GameEvent, s: GameState): void {
		if (s.sport !== 'baseball') return;
		this.hold(s);
		switch (e.type) {
			case 'enter': return this.enter();
			case 'exit': return this.exit();
		}
		if (s.visible) this.animate(e);
	}

	// FINAL needs nothing of its own: its strip and line score come with it
	private animate(e: GameEvent): void {
		const gs = must('.gs', this.root);
		switch (e.type) {
			case 'runs': return this.runsLand(e, true);
			case 'homer': return this.homer(e);
			case 'strikeout':
				this.dropBreak(); // a new stamp takes over from the last
				this.breakAnims = stampK(gs, e.looking);
				return this.say(e.strip);
			case 'halfOver':
				this.breakAnims.push(...settleHalf(gs, e.afterK ? K_MS : 0));
				return;
			case 'halfStart': return flipHalf(gs);
			case 'strip': return this.say(e);
		}
	}

	private say(strip: StripText | null): void {
		if (strip) this.notes.event(strip, NOTE_UP_MS);
	}

	// the callout takes the bug; as it wipes off, the runs count up and the strip names the hitter
	private homer(e: Homer): void {
		this.wordCallout(e.team, e.word, this.state.teams[e.team].name, HR_TIMING, (fresh) => this.runsLand(e, fresh));
		this.writeScore(e.team, e.from);
	}

	// fresh is false when another message or FINAL came after the home run; that one stays
	private runsLand(e: Runs, fresh: boolean): void {
		this.landScore({ el: this.teamEl(e.team, '.score'), flash: this.teamEl(e.team, '.flash'), count: { from: e.from, to: e.to } });
		if (fresh) this.say(e.strip);
	}

	// runs still under their callout show at once
	protected override clearCallout(): void {
		super.clearCallout();
		const s = this.s;
		if (s) TEAM_ORDER.forEach((team) => this.writeScore(team, runs(s, team)));
	}
}

export const baseballBug: BugFactory = (root, design) => new BaseballBug(root, design);
