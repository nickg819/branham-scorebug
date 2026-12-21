import { NOTE_UP_MS } from '../../../shared/constants';
import { HERO_EVENT_MS } from '../../../shared/football/constants';
import { timeoutsFor } from '../../../shared/football/periods';
import type { FootballState } from '../../../shared/football/types';
import { clockView, heroView, isCorrection } from '../../../shared/football/view';
import type { Design, GameEvent, GameState, Team, TeamInfo } from '../../../shared/types';
import { BACK, all, anim, must } from '../anim';
import { BugBase } from '../base';
import type { BugFactory } from '../bug';
import { fitText } from '../fit';
import { TEAM_ORDER } from '../sides';
import { FOOTBALL_DESIGNS, type FootballDesignSpec } from './designs';
import { type FbScore, SCORE_TIMING, finalStrip, flashPip, popBall } from './events';
import { HeroCell, type HeroEvent } from './hero';
import { FOOTBALL_SKELETON, pipsHTML } from './markup';

const POP: Keyframe[] = [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'none' }];
const NAME_MIN = 19;
const LABEL_MIN = 16; // fitText floor for OT and FINAL in the clock cell

// one football or flag football bug on screen, drawn from FootballState; no network here
export class FootballBug extends BugBase<FootballState> {
	readonly sport = 'football';
	private readonly d: FootballDesignSpec;
	private readonly hero: HeroCell;
	private leaving: Animation[] = [];
	private clockKey = '';
	private shown: Partial<Record<Team, number>> = {};
	private pips: Partial<Record<Team, string>> = {};

	constructor(root: HTMLElement, design: Design) {
		const spec = FOOTBALL_DESIGNS[design];
		super(root, design, { spec, skeleton: FOOTBALL_SKELETON[design], cls: 'football' });
		this.d = spec;
		this.hero = new HeroCell(root, spec, this.timers);
	}

	// B shows short names in a box that grows to hold them
	protected override nameFor(t: TeamInfo): string {
		return this.design === 'b' ? t.short : t.name;
	}

	render(s: GameState, now: number): void {
		if (s.sport !== 'football') return;
		const corrected = isCorrection(this.s, s);
		this.begin(s);
		if (corrected) this.dropMessages();
		this.tick(now);
		TEAM_ORDER.forEach((team) => this.renderTeam(s, team));
		this.hero.render(s, this.onScreen);
	}

	// a correction: what the strip and the event layer say may no longer be true
	private dropMessages(): void {
		this.notes.reset();
		this.hero.reset();
	}

	// clock cell; OT and FINAL shrink to fit it
	tick(now: number): void {
		if (!this.s) return;
		const v = clockView(this.s, now);
		const key = `${v.per}|${v.time}|${v.brk}|${v.rc}`;
		if (key === this.clockKey) return;
		this.clockKey = key;
		const cell = must(this.d.clock, this.root);
		const time = must('.time', cell);
		must('.per', cell).textContent = v.per;
		time.textContent = v.time;
		cell.classList.toggle('brk', v.brk);
		cell.classList.toggle('rc-on', v.rc);
		if (v.brk) fitText(time, LABEL_MIN);
		else time.style.fontSize = '';
	}

	private renderTeam(s: FootballState, team: Team): void {
		const { score, to } = s.scores[team];
		if (this.shown[team] !== score) {
			if (this.landingPending) this.clearCallout(); // a score change under the callout ends it; a new score plays its own
			this.writeScore(team, score);
		}
		this.shown[team] = score;
		this.renderPips(team, pipsHTML(to, timeoutsFor(s.rules, s.period)));
		const hasBall = s.ball.off === team && heroView(s, { home: '', away: '' }) !== null;
		must(`[data-team="${team}"]`, this.root).classList.toggle('has-ball', hasBall);
	}

	private renderPips(team: Team, html: string): void {
		if (this.pips[team] === html) return;
		this.pips[team] = html;
		this.teamEl(team, '.pips').innerHTML = html;
		must(`[data-team="${team}"]`, this.root).classList.toggle('no-to', html === '');
	}

	// C plate names shrink to fit beside the ball's room; the down cell's text fits again with the real font
	protected fitNames(): void {
		all('.c-plate .name', this.root).forEach((el) => fitText(el, NAME_MIN));
		this.hero.fit();
	}

	// logos, timeouts and the ball pop in, the scores count up, then one shine
	protected popIn(): void {
		this.popLogos();
		all('.pips i', this.root).forEach((pip, i) => anim(pip, [{ transform: 'scaleX(0)' }, { transform: 'none' }],
			{ duration: 220, delay: 760 + (i % 6) * 70 }));
		all('.has-ball .poss svg', this.root).forEach((el) => anim(el, POP, { duration: 420, delay: 1000, easing: BACK }));
		this.countScores((team) => this.state.scores[team].score);
		this.shine(1100);
	}

	// The exit holds its last frame while the bug is hidden. Chrome can garbage collect a finished animation nobody
	// refers to: it stays on the page but getAnimations no longer lists it, and the bug would come back blank.
	override exit(): void {
		super.exit();
		this.leaving = this.root.getAnimations({ subtree: true });
	}

	override enter(): void {
		this.dropExit();
		super.enter();
	}

	override show(): void {
		this.dropExit();
		super.show();
	}

	private dropExit(): void {
		this.leaving.forEach((a) => a.cancel());
		this.leaving = [];
	}

	// one-off animation for a hub event; s is the state that came with it (already rendered)
	play(e: GameEvent, s: GameState): void {
		if (s.sport !== 'football') return;
		this.hold(s);
		switch (e.type) {
			case 'fbScore': return this.scored(e);
			case 'hero': return this.heroEvent(e, e.ms);
			case 'teamTimeout': return this.timeoutUsed(e.team);
			case 'possessionPop': return popBall(this.root);
			case 'strip': return this.notes.event(e, NOTE_UP_MS);
			case 'final': return this.notes.event(finalStrip(s), NOTE_UP_MS);
			case 'enter': return this.enter();
			case 'exit': return this.exit();
		}
	}

	// a headline score takes the bug with its callout first; a try goes straight to the score and its strip
	private scored(e: FbScore): void {
		if (!this.state.visible) return; // render already shows the new score
		if (!e.word) return this.scoreLands(e, true);
		this.wordCallout(e.team, e.word, this.state.teams[e.team].name, SCORE_TIMING, (fresh) => this.scoreLands(e, fresh));
		this.writeScore(e.team, e.from);
	}

	// fresh is false when another message came after this score; that message stays
	private scoreLands(e: FbScore, fresh: boolean): void {
		this.landScore({ el: this.teamEl(e.team, '.score'), flash: this.teamEl(e.team, '.flash'), count: { from: e.from, to: e.to } });
		if (fresh) this.notes.event(e.strip, NOTE_UP_MS);
	}

	// a score still under its callout shows at once
	protected override clearCallout(): void {
		super.clearCallout();
		const s = this.s;
		if (s) TEAM_ORDER.forEach((team) => this.writeScore(team, s.scores[team].score));
	}

	private heroEvent(e: HeroEvent, ms: number): void {
		if (this.state.visible) this.hero.event(e, ms);
	}

	// the strip that says how many are left is an event of its own
	private timeoutUsed(team: Team): void {
		flashPip(this.teamEl(team, '.pips'));
		this.heroEvent({ text: 'TIMEOUT', team }, HERO_EVENT_MS);
	}
}

export const footballBug: BugFactory = (root, design) => new FootballBug(root, design);
