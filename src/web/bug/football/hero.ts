import type { FootballState } from '../../../shared/football/types';
import { downOpen, heroView } from '../../../shared/football/view';
import type { Team } from '../../../shared/types';
import { type Timers, anim, must } from '../anim';
import { shrinkUntil } from '../fit';
import type { FootballDesignSpec } from './designs';

export interface HeroEvent {
	text: string;
	team: Team | null; // null: flag yellow
}

const FLAG: HeroEvent = { text: 'FLAG', team: null };
const GAP = 12; // px kept between the down and the spot
const TEXT_MIN = 16;

// the down bar (B) or down cell (C): its text, the event layer over it, and whether it is open
export class HeroCell {
	private readonly el: HTMLElement;
	private s: FootballState | null = null;
	private shown = '';
	private temp: HeroEvent | null = null;

	constructor(private readonly root: HTMLElement, private readonly spec: Pick<FootballDesignSpec, 'hero' | 'spotPrefix' | 'kickSpot'>, private readonly timers: Timers) {
		this.el = must(spec.hero, root);
	}

	// rise: a new down slides up into place
	render(s: FootballState, rise: boolean): void {
		this.s = s;
		const v = heroView(s, { home: s.teams.home.short, away: s.teams.away.short });
		const spot = v?.spot && (this.spec.kickSpot || s.ball.phase !== 'freekick') ? this.spec.spotPrefix + v.spot : '';
		if (v) this.setText(v.main, spot, rise);
		this.sync();
	}

	private setText(main: string, spot: string, rise: boolean): void {
		const key = `${main}|${spot}`;
		if (key === this.shown) return;
		this.shown = key;
		const dd = must('.dd', this.el);
		if (rise && dd.textContent !== main) {
			anim(dd, [{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320 });
		}
		dd.textContent = main;
		must('.spot', this.el).textContent = spot;
		this.fit();
	}

	// both parts shrink together; offset sizes ignore a slide in progress
	fit(): void {
		const line = must('.line', this.el);
		const [dd, spot] = [must('.dd', line), must('.spot', line)];
		line.style.fontSize = '';
		shrinkUntil(line, TEXT_MIN, () => dd.offsetWidth + spot.offsetWidth + GAP <= line.clientWidth);
	}

	// a short event over the down; a flag that is still down shows again after it
	event(e: HeroEvent, ms: number): void {
		this.temp = e;
		this.timers.set('hero', () => this.reset(), ms);
		this.sync();
	}

	reset(): void {
		this.timers.clear('hero');
		this.temp = null;
		this.sync();
	}

	// opens or closes the cell and its event layer; the layer keeps its last text while it slides away
	private sync(): void {
		if (!this.s) return;
		const e = this.temp ?? (this.s.flag ? FLAG : null);
		const open = downOpen(this.s, e !== null);
		this.root.classList.toggle('down-off', !open);
		this.root.classList.toggle('down-hid', !this.s.downBar);
		this.el.classList.toggle('ev-on', open && e !== null);
		if (e) this.fill(e);
	}

	private fill(e: HeroEvent): void {
		const color = e.team && this.s?.teams[e.team].color;
		this.el.style.setProperty('--ev', color || 'var(--flag)');
		this.el.style.setProperty('--evt', color ? '#fff' : 'var(--ink)');
		must('.ev .txt', this.el).textContent = e.text;
	}
}
