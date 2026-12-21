import { GOAL_MS, NOTE_UP_MS, WIPE_MS } from '../../../shared/constants';
import { leader, made, periodOf } from '../../../shared/soccer/rules';
import { cardText, finalText, goalText, playingWithText } from '../../../shared/soccer/text';
import { clockView, isCorrection, pkSlotClasses } from '../../../shared/soccer/view';
import type { Design, GameEvent, GameState, SoccerState, Team, TeamInfo } from '../../../shared/types';
import { BACK, Timers, all, anim, must, quiet } from '../anim';
import type { ScoreBug } from '../bug';
import { countUp, fitText, stopCount } from '../fit';
import { logoEl } from '../markup';
import { TEAM_ORDER } from '../sides';
import { SOCCER_DESIGNS, type SoccerDesignSpec } from './designs';
import { buildGoalCallout, playGoalCallout } from './events';
import { SOCCER_SKELETON, pkHTML, setCards } from './markup';
import { SoccerNotes } from './notes';

type Goal = Extract<GameEvent, { type: 'goal' }>;
type Carded = Extract<GameEvent, { type: 'carded' }>;

const POP: Keyframe[] = [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'none' }];
const CARD_IN: Keyframe[] = [{ transform: 'translateY(-16px) rotate(-20deg) scale(1.7)', opacity: 0 }, { transform: 'none', opacity: 1 }];
const NAME_MIN = 21; // fits MENLO-ATHERTON beside the shootout total
const BREAK_MIN = 16; // fitText floor for break labels in the clock cell

// one soccer bug on screen, drawn from SoccerState; no network here
export class SoccerBug implements ScoreBug {
	readonly sport = 'soccer';
	readonly design: Design;
	private readonly d: SoccerDesignSpec;
	private readonly timers = new Timers();
	private readonly notes: SoccerNotes;
	private s: SoccerState | null = null;
	private teamsKey = '';
	private clockKey = '';
	private noteKey = '';
	private landing = false; // a goal's count-up is waiting for its callout to wipe off
	private logoVersion = '';
	private shown: Partial<Record<Team, number>> = {};
	private slots: Partial<Record<Team, string>> = {};
	private live = false;

	constructor(readonly root: HTMLElement, design: Design) {
		this.design = design;
		this.d = SOCCER_DESIGNS[design];
		root.className = `bug soccer ${design}`;
		root.innerHTML = SOCCER_SKELETON[design];
		this.notes = new SoccerNotes(root, this.d, this.timers);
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
		const corrected = isCorrection(this.s, s);
		this.s = s;
		this.notes.state = s;
		if (corrected) this.notes.reset();
		this.applyTeams(s.teams);
		this.tick(now);
		const pk = periodOf(s).kind === 'pk';
		if (this.root.classList.contains('pk-on') !== pk) {
			this.root.classList.toggle('pk-on', pk);
			this.fitNames(); // C's shootout total takes room from the names
		}
		TEAM_ORDER.forEach((team) => this.renderTeam(s, team, pk));
		const noteKey = `${s.note.until !== null}|${s.note.text}|${s.note.team}`;
		if (noteKey !== this.noteKey) this.notes.sync();
		this.noteKey = noteKey;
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
			if (this.landing) this.clearCallout(); // a score change under the callout ends it; a new goal plays its own
			this.writeScore(team, t.score);
		}
		this.shown[team] = t.score;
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
			this.teamEl(team, '.name').textContent = this.design === 'b' ? t.short : t.name;
			this.teamEl(team, '.logo').replaceWith(logoEl(t, this.logoVersion));
		});
		this.fitNames();
		void document.fonts.ready.then(() => this.fitNames());
	}

	// C plate names shrink to fit; B shows short names in a box that grows to hold them
	private fitNames(): void {
		all('.c-plate .name', this.root).forEach((el) => fitText(el, NAME_MIN));
	}

	// stops any count-up on the score and shows n
	private writeScore(team: Team, n: number): void {
		const el = this.teamEl(team, '.score');
		stopCount(el);
		el.textContent = String(n);
	}

	private cancelAnimations(): void {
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
		this.clearCallout();
		this.notes.reset();
		quiet(this.d.exit(this.root).finished.then(() => {
			if (!this.s?.visible) this.root.style.visibility = 'hidden';
		}));
	}

	// one-off animation for a hub event; s is the state that came with it (already rendered)
	play(e: GameEvent, s: GameState): void {
		if (s.sport !== 'soccer') return;
		this.s = s;
		this.notes.state = s;
		switch (e.type) {
			case 'goal': return this.goal(e);
			case 'carded': return this.carded(e);
			case 'pkKick': return this.pkKick(e.team, e.index);
			case 'final': return this.notes.event(finalText(s), leader(s), NOTE_UP_MS);
			case 'enter': return this.enter();
			case 'exit': return this.exit();
		}
	}

	// the callout takes the bug; as it wipes off, the score counts up and the strip names the goal
	private goal(e: Goal): void {
		if (!this.state.visible) return; // render already shows the new score
		this.goalCallout(e.team);
		this.writeScore(e.team, e.from);
		this.landing = true;
		const { posted } = this.notes;
		this.timers.set('goal', () => this.goalLands(e, posted), GOAL_MS - WIPE_MS);
	}

	// posted: the message count when the goal's callout started
	private goalLands(e: Goal, posted: number): void {
		this.landing = false;
		const el = this.teamEl(e.team, '.score');
		countUp(el, e.from, e.to, 750);
		anim(el, [{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 750, easing: BACK });
		this.teamEl(e.team, '.flash').animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 1000, easing: 'ease-out' });
		if (this.notes.posted !== posted) return; // a card or FINAL came after this goal; its message stays
		this.notes.event(goalText(this.state.teams[e.team].name, e.player, e.minute), e.team, NOTE_UP_MS);
	}

	private goalCallout(team: Team): void {
		this.clearCallout();
		this.root.classList.add('callout-up');
		this.timers.set('callout', () => this.root.classList.remove('callout-up'), GOAL_MS - WIPE_MS); // as the wipe-off starts
		const t = this.state.teams[team];
		const c = buildGoalCallout(t, logoEl(t, this.logoVersion));
		must(this.d.calloutHost, this.root).appendChild(c);
		playGoalCallout(c);
	}

	// a goal still under its callout shows its new score at once
	private clearCallout(): void {
		this.timers.clear('callout');
		this.timers.clear('goal');
		this.landing = false;
		this.root.classList.remove('callout-up');
		this.root.querySelector('.callout')?.remove();
		const s = this.s;
		if (s) TEAM_ORDER.forEach((team) => this.writeScore(team, s.scores[team].score));
	}

	// a player sent off drops in a red marker, then the strip says how many the team has left
	private carded(e: Carded): void {
		const name = this.state.teams[e.team].name;
		const then = e.playingWith === null ? null : { text: playingWithText(name, e.playingWith), team: e.team };
		const rc = then && this.teamEl(e.team, '.cards').lastElementChild;
		if (rc) anim(rc, CARD_IN, { duration: 520, delay: 120, easing: BACK });
		this.notes.event(cardText(e.kind, name, e.player, e.coach, e.minute), e.team, NOTE_UP_MS, e.kind, then);
	}

	private pkKick(team: Team, index: number): void {
		const slot = this.teamEl(team, '.pk').children[index];
		if (slot) anim(slot, POP, { duration: 320, easing: BACK });
	}

	destroy(): void {
		this.timers.clearAll();
		this.cancelAnimations();
		this.root.remove();
	}
}
