import { phaseOf, pointForTeam, points, server, setsWon } from '../../../shared/volleyball/rules';
import type { VolleyballState } from '../../../shared/volleyball/types';
import { type CenterView, centerView, histCells, isCorrection, setCells } from '../../../shared/volleyball/view';
import type { Design, GameEvent, GameState, Team, TeamInfo } from '../../../shared/types';
import { all, anim, must } from '../anim';
import { BugBase } from '../base';
import type { BugFactory } from '../bug';
import { countUp, fitText, stopCount } from '../fit';
import { TEAM_ORDER } from '../sides';
import { VOLLEYBALL_DESIGNS, type VolleyballDesignSpec } from './designs';
import { VOLLEYBALL_SKELETON, cellsHTML, histRowHTML, histStripHTML, pipsHTML } from './markup';

const POP: Keyframe[] = [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'none' }];
const NAME_MIN = 19; // fits EVERGREEN VALLEY on a C plate
const HIST_COL = 34; // px per finished set in B

// one volleyball bug on screen, drawn from VolleyballState; no network here
export class VolleyballBug extends BugBase<VolleyballState> {
	readonly sport = 'volleyball';
	private readonly d: VolleyballDesignSpec;
	private readonly drawn = new WeakMap<HTMLElement, string>();

	constructor(root: HTMLElement, design: Design) {
		const spec = VOLLEYBALL_DESIGNS[design];
		super(root, design, { spec, skeleton: VOLLEYBALL_SKELETON[design], cls: 'volleyball' });
		this.d = spec;
	}

	// B shows short names in a box that grows to hold them
	protected override nameFor(t: TeamInfo): string {
		return this.design === 'b' ? t.short : t.name;
	}

	render(s: GameState, now: number): void {
		if (s.sport !== 'volleyball') return;
		const corrected = isCorrection(this.s, s);
		this.begin(s);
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
			case 'enter': return this.enter();
			case 'exit': return this.exit();
		}
	}
}

export const volleyballBug: BugFactory = (root, design) => new VolleyballBug(root, design);
