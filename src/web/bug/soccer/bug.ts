import { NOTE_UP_MS } from '../../../shared/constants';
import { leader, made, periodOf } from '../../../shared/soccer/rules';
import { clockView, isCorrection, pkSlotClasses } from '../../../shared/soccer/view';
import type { Design, GameEvent, GameState, SoccerState, Team, TeamInfo } from '../../../shared/types';
import { BACK, all, anim, must } from '../anim';
import { BugBase } from '../base';
import { countUp, fitText } from '../fit';
import { TEAM_ORDER } from '../sides';
import { GOAL_TIMING } from '../word-callout';
import { SOCCER_DESIGNS, type SoccerDesignSpec } from './designs';
import { cardStrips, finalStrip, goalStrip } from './events';
import { SOCCER_SKELETON, pkHTML, setCards } from './markup';

type Goal = Extract<GameEvent, { type: 'goal' }>;
type Carded = Extract<GameEvent, { type: 'carded' }>;

const POP: Keyframe[] = [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'none' }];
const CARD_IN: Keyframe[] = [{ transform: 'translateY(-16px) rotate(-20deg) scale(1.7)', opacity: 0 }, { transform: 'none', opacity: 1 }];
const NAME_MIN = 21; // fits MENLO-ATHERTON beside the shootout total
const BREAK_MIN = 16; // fitText floor for break labels in the clock cell

// one soccer bug on screen, drawn from SoccerState; no network here
export class SoccerBug extends BugBase<SoccerState> {
	readonly sport = 'soccer';
	private readonly d: SoccerDesignSpec;
	private clockKey = '';
	private landing = false; // a goal's count-up is waiting for its callout to wipe off
	private shown: Partial<Record<Team, number>> = {};
	private slots: Partial<Record<Team, string>> = {};

	constructor(root: HTMLElement, design: Design) {
		const spec = SOCCER_DESIGNS[design];
		super(root, design, { spec, skeleton: SOCCER_SKELETON[design], cls: 'soccer' });
		this.d = spec;
	}

	// B shows short names in a box that grows to hold them
	protected override nameFor(t: TeamInfo): string {
		return this.design === 'b' ? t.short : t.name;
	}

	render(s: GameState, now: number): void {
		if (s.sport !== 'soccer') return;
		const corrected = isCorrection(this.s, s);
		this.begin(s);
		if (corrected) this.notes.reset();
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

	// C plate names shrink to fit; B shows short names in a box that grows to hold them
	protected fitNames(): void {
		all('.c-plate .name', this.root).forEach((el) => fitText(el, NAME_MIN));
	}

	// logos, red markers and shootout slots pop in, the scores count up, then one shine
	protected popIn(): void {
		this.popLogos();
		all('.rc, .pk i', this.root).forEach((m, i) => anim(m, POP, { duration: 260, delay: 760 + (i % 8) * 70 }));
		this.countScores((team) => this.state.scores[team].score);
		this.shine(1100);
	}

	// one-off animation for a hub event; s is the state that came with it (already rendered)
	play(e: GameEvent, s: GameState): void {
		if (s.sport !== 'soccer') return;
		this.hold(s);
		switch (e.type) {
			case 'goal': return this.goal(e);
			case 'carded': return this.carded(e);
			case 'pkKick': return this.pkKick(e.team, e.index);
			case 'final': return this.notes.event(finalStrip(s, leader(s)), NOTE_UP_MS);
			case 'enter': return this.enter();
			case 'exit': return this.exit();
		}
	}

	// the callout takes the bug; as it wipes off, the score counts up and the strip names the goal
	private goal(e: Goal): void {
		if (!this.state.visible) return; // render already shows the new score
		this.wordCallout(e.team, 'GOAL', this.state.teams[e.team].name, GOAL_TIMING);
		this.writeScore(e.team, e.from);
		this.landing = true;
		const { posted } = this.notes;
		this.timers.set('goal', () => this.goalLands(e, posted), GOAL_TIMING.ms - GOAL_TIMING.wipeMs);
	}

	// posted: the message count when the goal's callout started
	private goalLands(e: Goal, posted: number): void {
		this.landing = false;
		const el = this.teamEl(e.team, '.score');
		countUp(el, e.from, e.to, 750);
		anim(el, [{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 750, easing: BACK });
		this.teamEl(e.team, '.flash').animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 1000, easing: 'ease-out' });
		if (this.notes.posted !== posted) return; // a card or FINAL came after this goal; its message stays
		this.notes.event(goalStrip(e, this.state.teams[e.team]), NOTE_UP_MS);
	}

	// a goal still under its callout shows its new score at once
	protected override clearCallout(): void {
		this.timers.clear('goal');
		this.landing = false;
		super.clearCallout();
		const s = this.s;
		if (s) TEAM_ORDER.forEach((team) => this.writeScore(team, s.scores[team].score));
	}

	// a player sent off drops in a red marker, then the strip says how many the team has left
	private carded(e: Carded): void {
		const { note, then } = cardStrips(e, this.state.teams[e.team]);
		const rc = then && this.teamEl(e.team, '.cards').lastElementChild;
		if (rc) anim(rc, CARD_IN, { duration: 520, delay: 120, easing: BACK });
		this.notes.event(note, NOTE_UP_MS, then);
	}

	private pkKick(team: Team, index: number): void {
		const slot = this.teamEl(team, '.pk').children[index];
		if (slot) anim(slot, POP, { duration: 320, easing: BACK });
	}
}
