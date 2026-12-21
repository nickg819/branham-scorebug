import { made, periodOf } from '../../../shared/soccer/rules';
import { clockView, pkSlotClasses } from '../../../shared/soccer/view';
import type { Design, GameEvent, GameState, SoccerState, Team, TeamInfo } from '../../../shared/types';
import { all, anim, must, quiet } from '../anim';
import type { ScoreBug } from '../bug';
import { countUp, fitText, stopCount } from '../fit';
import { logoEl } from '../markup';
import { TEAM_ORDER } from '../sides';
import { SOCCER_DESIGNS, type SoccerDesignSpec } from './designs';
import { SOCCER_SKELETON, pkHTML, setCards } from './markup';

const POP: Keyframe[] = [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'none' }];
const BREAK_MIN = 16; // fitText floor for break labels in the clock cell

// one soccer bug on screen, drawn from SoccerState; no network here
export class SoccerBug implements ScoreBug {
	readonly sport = 'soccer';
	readonly design: Design;
	private readonly d: SoccerDesignSpec;
	private s: SoccerState | null = null;
	private teamsKey = '';
	private clockKey = '';
	private logoVersion = '';
	private shown: Partial<Record<Team, number>> = {};
	private slots: Partial<Record<Team, string>> = {};
	private live = false;

	constructor(readonly root: HTMLElement, design: Design) {
		this.design = design;
		this.d = SOCCER_DESIGNS[design];
		root.className = `bug soccer ${design}`;
		root.innerHTML = SOCCER_SKELETON[design];
	}

	private teamEl(team: Team, sel: string): HTMLElement {
		return must(`[data-team="${team}"] ${sel}`, this.root);
	}

	private get state(): SoccerState {
		if (!this.s) throw new Error('scorebug: bug used before render');
		return this.s;
	}

	render(s: GameState, now: number): void {
		if (s.sport !== 'soccer') return;
		this.s = s;
		this.applyTeams(s.teams);
		this.tick(now);
		const pk = periodOf(s).kind === 'pk';
		if (this.root.classList.contains('pk-on') !== pk) {
			this.root.classList.toggle('pk-on', pk);
			this.fitNames(); // C's shootout total takes room from the names
		}
		TEAM_ORDER.forEach((team) => this.renderTeam(s, team, pk));
	}

	// clock cell; break labels shrink to fit it
	tick(now: number): void {
		if (!this.s) return;
		const v = clockView(this.s, this.design, now);
		const key = `${v.per}|${v.time}|${v.brk}`;
		if (key === this.clockKey) return;
		this.clockKey = key;
		const time = must('.time', this.root);
		must('.per', this.root).textContent = v.per;
		time.textContent = v.time;
		must(this.d.clock, this.root).classList.toggle('brk', v.brk);
		if (v.brk) fitText(time, BREAK_MIN);
		else time.style.fontSize = '';
	}

	private renderTeam(s: SoccerState, team: Team, pk: boolean): void {
		const t = s.scores[team];
		if (this.shown[team] !== t.score) {
			const score = this.teamEl(team, '.score');
			stopCount(score);
			score.textContent = String(t.score);
			this.shown[team] = t.score;
		}
		setCards(this.teamEl(team, '.cards'), t.reds);
		const slots = pk ? pkHTML(pkSlotClasses(s, team)) : '';
		if (this.slots[team] !== slots) this.teamEl(team, '.pk').innerHTML = slots;
		this.slots[team] = slots;
		this.teamEl(team, '.pkt').textContent = String(made(s, team));
		this.root.querySelector(`[data-team="${team}"] .c-meta`)?.classList.toggle('on', t.reds > 0 || pk);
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
			this.root.style.setProperty(`--${team}-accent`, t.accent);
			this.teamEl(team, '.name').textContent = this.design === 'b' ? t.short : t.name;
			this.teamEl(team, '.logo').replaceWith(logoEl(t, this.logoVersion));
		});
		this.fitNames();
		void document.fonts.ready.then(() => this.fitNames());
	}

	// C plate names shrink to fit; B shows short names in a box that grows to hold them
	private fitNames(): void {
		all('.c-plate .name', this.root).forEach((el) => fitText(el));
	}

	private cancelAnimations(): void {
		this.root.getAnimations({ subtree: true }).forEach((a) => a.cancel());
	}

	// stops whatever is playing and puts the bug on screen
	private reveal(): void {
		this.cancelAnimations();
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
	}

	enter(): void {
		this.reveal();
		this.d.enter(this.root);
		this.popIn();
	}

	// logos, red markers and shootout slots pop in, the scores count up, then one shine
	private popIn(): void {
		all('.logo', this.root).forEach((logo, i) => anim(logo, [
			{ transform: 'scale(0) rotate(-14deg)' }, { transform: 'scale(1.15) rotate(3deg)', offset: 0.7 }, { transform: 'none' },
		], { duration: 520, delay: 520 + i * 110, easing: 'ease-out' }));
		all('.rc, .pk i', this.root).forEach((m, i) => anim(m, POP, { duration: 260, delay: 760 + (i % 8) * 70 }));
		TEAM_ORDER.forEach((team, i) => countUp(this.teamEl(team, '.score'), 0, this.state.scores[team].score, 800, 600 + i * 100));
		this.shine(1100);
	}

	shine(delay = 0): void {
		all('.fx .shine', this.root).forEach((s, i) => anim(s, [{ transform: 'translateX(-120%)' }, { transform: 'translateX(320%)' }],
			{ duration: 900, delay: delay + i * 120, easing: 'ease-in-out' }));
	}

	exit(): void {
		this.live = false;
		quiet(this.d.exit(this.root).finished.then(() => {
			if (!this.s?.visible) this.root.style.visibility = 'hidden';
		}));
	}

	// one-off animation for a hub event; s is the state that came with it (already rendered)
	play(e: GameEvent, s: GameState): void {
		if (s.sport !== 'soccer') return;
		this.s = s;
		if (e.type === 'enter') this.enter();
		else if (e.type === 'exit') this.exit();
	}

	destroy(): void {
		this.cancelAnimations();
		this.root.remove();
	}
}
