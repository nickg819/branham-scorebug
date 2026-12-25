import { NOTE_UP_MS } from '../../shared/constants';
import { inBonus, other, periodLabel, shownClock } from '../../shared/rules';
import type { Design, GameEvent, GameState, BasketballState, Sport, Team, TeamInfo, TimeoutKind } from '../../shared/types';
import { BACK, Held, Timers, all, anim, must, quiet } from './anim';
import { DESIGNS, type DesignSpec } from './designs';
import { mountCallout } from './callout-name';
import { buildCallout, floatPoints, playCallout } from './events';
import { countUp, fitPlateNames, stopCount } from './fit';
import { SKELETON, logoEl, pipsHTML } from './markup';
import { Notes } from './note';
import { TEAM_ORDER, nameIn, sideOf } from './sides';
import { baseballBug } from './baseball/bug';
import { footballBug } from './football/bug';
import { SoccerBug } from './soccer/bug';
import { volleyballBug } from './volleyball/bug';

const DOT = '\u00b7';

// what the strip calls a basket by the player who made it
const basketWord = (pts: number): string => (pts === 1 ? 'FREE THROW' : pts === 3 ? '3-POINTER' : `${pts} POINTS`);
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 'S'}`;

// what the bug page and setup preview drive, whichever sport is on screen
export interface ScoreBug {
	readonly sport: Sport;
	readonly design: Design;
	readonly onScreen: boolean;
	readonly root: HTMLElement;
	render(s: GameState, now: number): void;
	play(e: GameEvent, s: GameState): void;
	tick(now: number): void;
	enter(): void;
	exit(): void;
	show(): void;
	shine(delay?: number): void;
	destroy(): void;
}

// one bug on screen, drawn from BasketballState; no network here (the setup page previews with it)
export class Bug implements ScoreBug {
	readonly sport = 'basketball';
	readonly design: Design;
	private readonly d: DesignSpec;
	private readonly timers = new Timers();
	private readonly notes: Notes;
	private s: BasketballState | null = null;
	private teamsKey = '';
	private noteKey = '';
	private logoVersion = '';
	private shown: Partial<Record<Team, number>> = {};
	private pips: Partial<Record<Team, string>> = {};
	private live = false;
	private readonly leaving = new Held();

	constructor(readonly root: HTMLElement, design: Design) {
		this.design = design;
		this.d = DESIGNS[design];
		root.className = `bug ${design}`;
		root.innerHTML = SKELETON[design];
		this.notes = new Notes(root, this.d, this.timers);
	}

	private teamEl(team: Team, sel: string): HTMLElement {
		return must(`[data-team="${team}"] ${sel}`, this.root);
	}

	private get state(): BasketballState {
		if (!this.s) throw new Error('scorebug: bug used before render');
		return this.s;
	}

	render(s: GameState, now: number): void {
		if (s.sport !== 'basketball') return;
		this.s = s;
		this.notes.state = s;
		this.applyTeams(s.teams);
		must('.per', this.root).textContent = periodLabel(s.period, s.rules.periods, this.d.perLong);
		this.tick(now);
		TEAM_ORDER.forEach((team) => this.renderTeam(s, team));
		const noteKey = `${s.note.until !== null}|${s.note.text}|${s.note.team}`;
		if (noteKey !== this.noteKey) this.notes.sync();
		this.noteKey = noteKey;
	}

	// clock text only
	tick(now: number): void {
		must('.time', this.root).textContent = shownClock(this.state.clock, now);
	}

	private renderTeam(s: BasketballState, team: Team): void {
		const t = s.scores[team];
		if (this.shown[team] !== t.score) {
			const score = this.teamEl(team, '.score');
			stopCount(score);
			score.textContent = String(t.score);
			this.shown[team] = t.score;
		}
		const pips = pipsHTML(s, team);
		if (this.pips[team] !== pips) this.teamEl(team, '.pips').innerHTML = pips;
		this.pips[team] = pips;
		this.teamEl(team, '.fouls').textContent = `FOULS ${t.fouls}`;
		must(this.d.bonusSel(sideOf(this.design, team)), this.root).classList.toggle('on', inBonus(s, team));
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
			this.teamEl(team, '.name').textContent = nameIn(this.d.id, t);
			this.teamEl(team, '.logo').replaceWith(logoEl(t, this.logoVersion));
		});
		this.fitNames();
		void document.fonts.ready.then(() => this.fitNames());
	}

	private fitNames(): void {
		fitPlateNames(this.root);
	}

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
		this.d.enter(this.root);
		this.popIn();
		// the note bar waits until the entrance has played out
		this.notes.entering = true;
		this.notes.sync();
		this.timers.set('enter', () => {
			this.notes.entering = false;
			this.notes.sync();
		}, 1300);
	}

	private popIn(): void {
		all('.logo', this.root).forEach((logo, i) => anim(logo, [
			{ transform: 'scale(0) rotate(-14deg)' }, { transform: 'scale(1.15) rotate(3deg)', offset: 0.7 }, { transform: 'none' },
		], { duration: 520, delay: 520 + i * 110, easing: 'ease-out' }));
		all('.pips i', this.root).forEach((pip, i) => anim(pip, [{ transform: 'scaleX(0)' }, { transform: 'none' }],
			{ duration: 220, delay: 760 + (i % 8) * 70 }));
		TEAM_ORDER.forEach((team, i) => countUp(this.teamEl(team, '.score'), 0, this.state.scores[team].score, 800, 600 + i * 100));
		this.shine(1100);
	}

	shine(delay = 0): void {
		all('.fx .shine', this.root).forEach((s, i) => anim(s, [{ transform: 'translateX(-120%)' }, { transform: 'translateX(320%)' }],
			{ duration: 900, delay: delay + i * 120, easing: 'ease-in-out' }));
	}

	exit(): void {
		this.live = false;
		this.clearCallout();
		this.notes.reset();
		const out = this.d.exit(this.root);
		this.leaving.keep(this.root);
		quiet(out.finished.then(() => {
			if (!this.s?.visible) this.root.style.visibility = 'hidden';
		}));
	}

	// one-off animation for a hub event; s is the state that came with it (already rendered)
	play(e: GameEvent, s: GameState): void {
		if (s.sport !== 'basketball') return;
		this.s = s;
		this.notes.state = s;
		switch (e.type) {
			case 'scored': return this.scored(e.team, e.from, e.to, e.player);
			case 'fouled': return this.fouled(e.team, e.player);
			case 'doubleFoul': return this.doubleFoul();
			case 'timeout': return this.timeoutUsed(e.team, e.kind);
			case 'periodChanged': return this.notes.showStrip(null);
			case 'periodOver': return this.notes.showStrip(e.message);
			case 'enter': return this.enter();
			case 'exit': return this.exit();
		}
	}

	private scored(team: Team, from: number, to: number, player = ''): void {
		const el = this.teamEl(team, '.score'); // already shows the new score: it lands in one step, no count through
		anim(el, [{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 750, easing: BACK });
		this.teamEl(team, '.flash').animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 1000, easing: 'ease-out' });
		if (to - from === 3) this.threeCallout(team);
		else if (to > from) floatPoints(el, to - from, this.d.floatBeside);
		if (player) this.notes.event(`${player} ${DOT} ${basketWord(to - from)}`, team, NOTE_UP_MS);
	}

	private threeCallout(team: Team): void {
		this.clearCallout();
		this.root.classList.add('callout-up');
		this.timers.set('callout', () => this.root.classList.remove('callout-up'), 2040); // as the wipe-off starts
		const t = this.state.teams[team];
		const c = buildCallout(t, logoEl(t, this.logoVersion));
		mountCallout(must(this.d.calloutHost, this.root), c, t);
		playCallout(c);
	}

	private clearCallout(): void {
		this.timers.clear('callout');
		this.root.classList.remove('callout-up');
		this.root.querySelector('.callout')?.remove();
	}

	private timeoutUsed(team: Team, kind: TimeoutKind): void {
		const pip = all(`[data-team="${team}"] .pips i.used.p${kind}`, this.root)[0];
		pip?.animate([{ backgroundColor: '#fff', transform: 'scaleY(2.4)' }, { backgroundColor: 'rgba(255,255,255,.25)', transform: 'none' }], { duration: 700 });
		const t = this.state.scores[team];
		const left = t.to60 + t.to30;
		const name = this.state.teams[team].name;
		if (this.d.eventCell) this.notes.showEvent('TIMEOUT', team, 4000);
		const text = this.d.eventCell ? `${name} ${DOT} ${plural(left, 'TIMEOUT')} LEFT` : `TIMEOUT ${DOT} ${name} ${DOT} ${left} LEFT`;
		this.notes.event(text, team, NOTE_UP_MS);
	}

	private punchFouls(team: Team, easing?: string): void {
		const opts: KeyframeAnimationOptions = easing ? { duration: 700, easing } : { duration: 700 };
		anim(this.teamEl(team, '.fouls'), [{ transform: 'scale(1.7)', color: 'var(--bonus)' }, { transform: 'none' }], opts);
	}

	// the foul that reaches the bonus line says who is in the bonus instead of the foul count
	private fouled(team: Team, player = ''): void {
		const s = this.state;
		const opp = other(team);
		const n = s.scores[team].fouls;
		this.punchFouls(team, 'ease-out');
		const bonusNow = n === s.rules.bonusAt && s.scores[opp].bonus === 'auto';
		if (player) {
			const then = bonusNow ? `${s.teams[opp].name} IN THE BONUS` : plural(n, 'TEAM FOUL');
			this.notes.event(`${player} ${DOT} FOUL ${DOT} ${then}`, team, NOTE_UP_MS);
		} else if (bonusNow) this.notes.event(`${s.teams[opp].name} IN THE BONUS`, opp, NOTE_UP_MS);
		else this.notes.event(`FOUL ${DOT} ${s.teams[team].name} ${DOT} ${plural(n, 'TEAM FOUL')}`, team, NOTE_UP_MS);
	}

	private doubleFoul(): void {
		TEAM_ORDER.forEach((team) => this.punchFouls(team));
		this.notes.event('DOUBLE FOUL', null, NOTE_UP_MS);
	}

	destroy(): void {
		this.timers.clearAll();
		this.cancelAnimations();
		this.root.remove();
	}
}

export interface MountOptions {
	animate: boolean;
}

export type BugFactory = (root: HTMLElement, design: Design) => ScoreBug;

export const BUG_FOR: Record<Sport, BugFactory> = {
	basketball: (root, design) => new Bug(root, design),
	soccer: (root, design) => new SoccerBug(root, design),
	volleyball: volleyballBug,
	baseball: baseballBug,
	football: footballBug,
};

// builds a bug for s.sport and s.design inside el (a 1920x1080 stage), draws s, and shows it if s.visible
export function mountBug(el: HTMLElement, s: GameState, opts: MountOptions): ScoreBug {
	const root = document.createElement('div');
	el.appendChild(root);
	const bug = BUG_FOR[s.sport](root, s.design);
	bug.render(s, Date.now());
	if (s.visible && opts.animate) bug.enter();
	else if (s.visible) bug.show();
	return bug;
}
