import { NOTE_UP_MS } from '../../../shared/constants';
import { phaseOf, pointForTeam, points, server, setsWon } from '../../../shared/volleyball/rules';
import type { VolleyballState } from '../../../shared/volleyball/types';
import { type CenterView, centerView, histCells, isCorrection, setCells } from '../../../shared/volleyball/view';
import type { Design, GameEvent, GameState, Team, TeamInfo } from '../../../shared/types';
import { BACK, all, anim, must } from '../anim';
import { BugBase } from '../base';
import type { BugFactory } from '../bug';
import { countUp, fitText, stopCount } from '../fit';
import { TEAM_ORDER } from '../sides';
import { VOLLEYBALL_DESIGNS, type VolleyballDesignSpec } from './designs';
import { type Rally, type TimeoutCalled, WON_TIMING, type Won, timeoutStrip } from './events';
import { VOLLEYBALL_SKELETON, cellsHTML, histRowHTML, histStripHTML, pipsHTML } from './markup';
import { fitWonLine } from './won-line';

const POP: Keyframe[] = [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'none' }];
const NAME_MIN = 19; // every listed school fits a C plate in full size; only longer typed-in names shrink
const HIST_COL = 34; // px per finished set in B
const NOTE_MIN = 14; // fitText floor for C's note bar

// one volleyball bug on screen, drawn from VolleyballState; no network here
export class VolleyballBug extends BugBase<VolleyballState> {
	readonly sport = 'volleyball';
	private readonly d: VolleyballDesignSpec;
	private readonly drawn = new WeakMap<HTMLElement, string>();

	constructor(root: HTMLElement, design: Design) {
		const spec = VOLLEYBALL_DESIGNS[design];
		super(root, design, { spec, skeleton: VOLLEYBALL_SKELETON[design], cls: 'volleyball' });
		this.d = spec;
		if (spec.noteBar) this.keepNoteFitted(must(`${spec.noteBar} .txt`, root));
	}

	// a card can name both schools; whatever fills the note bar shrinks to stay between the logos
	private keepNoteFitted(txt: HTMLElement): void {
		new MutationObserver(() => fitText(txt, NOTE_MIN)).observe(txt, { childList: true });
	}

	// B shows short names in a box that grows to hold them
	protected override nameFor(t: TeamInfo): string {
		return this.design === 'b' ? t.short : t.name;
	}

	render(s: GameState, now: number): void {
		if (s.sport !== 'volleyball') return;
		const corrected = isCorrection(this.s, s);
		const stale = corrected || this.s?.cur !== s.cur;
		this.begin(s);
		if (stale && this.landingPending) this.clearCallout(); // the set it announces was reopened or left behind
		if (corrected) this.notes.reset();
		this.tick(now);
		this.draw(must('.cells', this.root), cellsHTML(setCells(s)));
		TEAM_ORDER.forEach((team) => this.renderTeam(s, team));
		this.renderHist(s);
		this.renderEventCell(s);
	}

	// the set number, or the timeout or break countdown
	tick(now: number): void {
		if (!this.s) return;
		const v: CenterView = centerView(this.s, now, this.design);
		const center = must(this.d.center, this.root);
		center.classList.toggle('labeled', v.per !== '');
		this.draw(must('.per', center), v.per);
		this.draw(must('.time', center), v.time);
	}

	// writes only what changed, so an animation or count-up on it plays on
	private draw(el: HTMLElement, html: string): void {
		if (this.drawn.get(el) === html) return;
		this.drawn.set(el, html);
		stopCount(el);
		el.innerHTML = html;
	}

	private renderTeam(s: VolleyballState, team: Team): void {
		const set = s.sets[s.cur];
		this.draw(this.teamEl(team, '.score'), String(points(set, team)));
		this.draw(this.teamEl(team, '.sw'), String(setsWon(s, team)));
		this.draw(this.teamEl(team, '.pips'), pipsHTML(set.to[team], s.rules.toPerSet));
		this.teamEl(team, '.srv').classList.toggle('on', phaseOf(s) === 'play' && server(set) === team);
		const kind = pointForTeam(s, team);
		const tag = must(this.d.tag(team), this.root);
		if (kind) this.draw(tag, kind === 'match' ? 'MATCH POINT' : 'SET POINT'); // a closing tag keeps its text
		tag.classList.toggle('on', kind !== null && s.visible);
	}

	// finished sets: a column per set in B's rows, a strip above C's center block; a closing one keeps its text
	private renderHist(s: VolleyballState): void {
		const sets = histCells(s);
		const cells = setCells(s);
		if (this.design === 'c') {
			const strip = must('.c-hist', this.root);
			if (sets) this.draw(strip, histStripHTML(sets, cells));
			return void strip.classList.toggle('on', Boolean(sets?.length) && s.visible);
		}
		TEAM_ORDER.forEach((team) => {
			const col = this.teamEl(team, '.hist');
			if (sets) this.draw(col, histRowHTML(sets, cells, team));
			col.style.width = `${(sets?.length ?? 0) * HIST_COL}px`;
		});
	}

	// C's TIMEOUT cell, in the color of the team that called it, up while the timeout runs
	private renderEventCell(s: VolleyballState): void {
		if (!this.d.eventCell) return;
		const cell = must(this.d.eventCell, this.root);
		const on = s.timeout !== null && s.visible;
		if (s.timeout) cell.style.setProperty('--ev', s.teams[s.timeout].color);
		cell.classList.toggle('on', on);
		this.root.classList.toggle('ev-on', on);
	}

	// C plate names shrink to fit; B shows short names in a box that grows to hold them
	protected fitNames(): void {
		all('.c-plate .name', this.root).forEach((el) => fitText(el, NAME_MIN));
	}

	// logos, timeout pips, set cells and the serve ball pop in, the scores and sets won count up, then one shine
	protected popIn(): void {
		const s = this.state;
		this.popLogos();
		all('.pips i', this.root).forEach((pip, i) => anim(pip, [{ transform: 'scaleX(0)' }, { transform: 'none' }],
			{ duration: 300, delay: 760 + (i % 4) * 70 }));
		all('.cells i, .srv.on .ball', this.root).forEach((m, i) => anim(m, POP, { duration: 280, delay: 820 + i * 60 }));
		all('.c-event, .c-hist', this.root).forEach((el) => anim(el, [{ opacity: 0 }, {}], { duration: 200, delay: 460 })); // after the block they sit on
		this.countScores((team) => points(s.sets[s.cur], team));
		TEAM_ORDER.forEach((team, i) => countUp(this.teamEl(team, '.sw'), 0, setsWon(s, team), 500, 700 + i * 100));
		this.shine(1100);
	}

	// one-off animation for a hub event; s is the state that came with it (already rendered)
	play(e: GameEvent, s: GameState): void {
		if (s.sport !== 'volleyball') return;
		this.hold(s);
		switch (e.type) {
			case 'rally': return this.rally(e);
			case 'teamTimeout': return this.timeoutCalled(e);
			case 'strip': return this.notes.event({ text: e.text, team: e.team, glyphs: e.glyphs }, NOTE_UP_MS);
			case 'enter': return this.enter();
			case 'exit': return this.exit();
		}
	}

	// the score ticks up with a small punch and the ball pops in on a side out; then the set callout, or the call or card
	private rally(e: Rally): void {
		if (!this.state.visible) return; // render already shows the new score
		const score = this.teamEl(e.team, '.score');
		countUp(score, e.to - 1, e.to, 300);
		anim(score, [{ transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 420, easing: BACK });
		if (e.won) return this.won(e, e.won);
		if (e.sideOut) anim(this.teamEl(e.team, '.ball'), POP, { duration: 340, easing: BACK });
		if (e.say) this.notes.event(e.say, NOTE_UP_MS);
	}

	// as the callout wipes off, the sets-won cell punches and the strip gives the result, then the call or card that ended it
	private won(e: Rally, { word, who, strip }: Won): void {
		this.wordCallout(e.team, word, who, WON_TIMING, (fresh) => {
			this.landScore({ el: this.teamEl(e.team, '.sw'), flash: this.teamEl(e.team, '.flash'), punch: 1.5, ms: 700 });
			if (fresh) this.notes.event(strip, NOTE_UP_MS, e.say);
		});
		fitWonLine(this.root, this.state.teams[e.team]);
	}

	private timeoutCalled(e: TimeoutCalled): void {
		all(`[data-team="${e.team}"] .pips i.used`, this.root).at(-1)?.animate(
			[{ backgroundColor: '#fff', transform: 'scaleY(2.4)' }, { backgroundColor: 'rgba(255,255,255,.25)', transform: 'none' }], { duration: 700 });
		this.notes.event(timeoutStrip(e, this.state.teams[e.team], this.design), NOTE_UP_MS);
	}
}

export const volleyballBug: BugFactory = (root, design) => new VolleyballBug(root, design);
