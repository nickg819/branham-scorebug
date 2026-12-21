import { isAdded } from '../../shared/added-sports';
import { NOTE_UP_MS } from '../../shared/constants';
import { reduceSoccer } from '../../shared/soccer/reducer';
import type { Action, AddedSport, GameEvent, GameState, Sport, Team } from '../../shared/types';
import { keySpecFor, renderKeySvg } from '../../plugin/keys';
import { type ScoreBug, mountBug } from '../../web/bug/bug';
import { h } from '../../web/control/dom';
import { pressStep, syncKept, tickKept, type Kept, type Played } from './added-session';
import { addedRules, previewState, sampleFor, shownTeams, type Sample, type SetupModel } from './model';
import type { KeyDef, PreviewStep } from './sport-setup';
import { addedSetup } from './sports';
import { btn } from './ui';

const STAGE_W = 1920;
const SAMPLE_NOTE = 'Senior night';
const TICK_MS = 250; // an added sport's countdowns run while it shows

// what a preview button can do; each sport lists its own buttons and key faces
interface Ctl {
	enter(): void;
	three(team: Team): void;
	soccer(a: Action): void;
	showNote(): void;
	resetScore(): void;
}

const SOCCER_GOAL = (team: Team): Action => ({ type: 'goal', team, player: '' });
const OPPONENT_RED: Action = { type: 'card', team: 'away', kind: 'red', player: '', coach: false };

const BUTTONS: Record<'basketball' | 'soccer', [string, (c: Ctl) => void][]> = {
	basketball: [
		['Play entrance', (c) => c.enter()],
		['+3 opponent', (c) => c.three('away')],
		['+3 Branham', (c) => c.three('home')],
		['Show note', (c) => c.showNote()],
		['Reset score', (c) => c.resetScore()],
	],
	soccer: [
		['Play entrance', (c) => c.enter()],
		['Goal opponent', (c) => c.soccer(SOCCER_GOAL('away'))],
		['Goal Branham', (c) => c.soccer(SOCCER_GOAL('home'))],
		['Red card opponent', (c) => c.soccer(OPPONENT_RED)],
		['Show note', (c) => c.showNote()],
		['Reset score', (c) => c.resetScore()],
	],
};

const KEYS: Record<'basketball' | 'soccer', KeyDef[]> = {
	basketball: [
		['score', { team: 'away', delta: 2 }, 'Opponent score'],
		['score', { team: 'home', delta: 2 }, 'Branham score'],
		['foul', { team: 'away', delta: 1 }, 'Opponent foul'],
	],
	soccer: [
		['score', { team: 'away', delta: 1 }, 'Opponent goal'],
		['score', { team: 'home', delta: 1 }, 'Branham goal'],
		['card', { team: 'away', cardKind: 'yellow' }, 'Opponent yellow'],
	],
};

export interface Preview {
	root: HTMLElement;
	keysRoot: HTMLElement;
	update(m: SetupModel): void;
}

// the real bug renderer on a 1920 x 1080 stage, scaled to the frame's width
class BugPreview implements Preview, Ctl {
	readonly root: HTMLElement;
	readonly keysRoot: HTMLElement;
	private readonly frame = h('div', 's-frame');
	private readonly stage = h('div', 's-stage');
	private readonly keys = h('div', 's-keys');
	private readonly actions = h('div', 's-row');
	private bug: ScoreBug | null = null;
	private model: SetupModel | null = null;
	private sport: Sport = 'basketball';
	private sample: Sample = sampleFor('basketball');
	private kept: Kept | null = null; // an added sport's whole state, played forward by its buttons
	private ticker = 0;
	private noteUntil: number | null = null; // the sample note, timed as the hub times one on air
	private noteTimer = 0;

	constructor() {
		this.frame.append(this.stage);
		new ResizeObserver(() => this.fit()).observe(this.frame);
		this.setButtons();
		this.root = h('div', 's-preview', this.frame, this.actions);
		this.keysRoot = h('div', 's-preview', h('h3', '', 'Stream Deck keys'), this.keys);
	}

	private fit(): void {
		this.stage.style.transform = `scale(${this.frame.clientWidth / STAGE_W})`;
	}

	private setButtons(): void {
		const sport = this.sport;
		if (isAdded(sport)) this.actions.replaceChildren(...addedSetup(sport).buttons.map(([text, step]) => btn(text, () => this.step(step))));
		else this.actions.replaceChildren(...BUTTONS[sport].map(([text, run]) => btn(text, () => run(this))));
	}

	private base(): GameState | null {
		if (isAdded(this.sport)) return this.kept?.state ?? null;
		return this.model && previewState(this.model, this.sample);
	}

	private state(): GameState | null {
		const s = this.base();
		return s && this.noteUntil !== null ? { ...s, note: { text: SAMPLE_NOTE, team: 'home', until: this.noteUntil } } : s;
	}

	private redraw(): void {
		if (this.model) this.update(this.model);
	}

	enter(): void {
		this.bug?.enter();
	}

	// up for NOTE_UP_MS, then hidden; a second press restarts the hold, a design switch redraws it
	showNote(): void {
		window.clearTimeout(this.noteTimer);
		this.noteUntil = Date.now() + NOTE_UP_MS;
		this.redraw();
		this.noteTimer = window.setTimeout(() => {
			this.noteUntil = null;
			this.redraw();
		}, NOTE_UP_MS);
	}

	// a new sport starts from its own sample, with its own buttons and background
	private switchSport(sport: Sport): void {
		this.bug?.destroy();
		this.bug = null;
		this.kept = null;
		this.sport = sport;
		this.sample = sampleFor(sport);
		this.frame.dataset.sport = sport;
		delete this.frame.dataset.mode;
		this.setButtons();
		this.setTicker(isAdded(sport));
	}

	// the timer runs only while an added sport shows
	private setTicker(on: boolean): void {
		window.clearInterval(this.ticker);
		this.ticker = on ? window.setInterval(() => this.tick(), TICK_MS) : 0;
	}

	private tick(): void {
		if (!this.kept || !this.bug) return;
		const before = this.kept;
		const played = tickKept(before, Date.now());
		this.kept = played.kept;
		this.bug.tick(Date.now());
		if (played.kept.state !== before.state || played.events.length) this.show(played);
	}

	// draws the kept state and plays what the actions did
	private show(played: Played): void {
		const s = this.state();
		if (!s || !this.bug) return;
		this.bug.render(s, Date.now());
		played.events.forEach((e: GameEvent) => this.bug?.play(e, s));
		this.renderKeys(s);
	}

	private step(step: PreviewStep<AddedSport>): void {
		if (step === 'entrance') return this.enter();
		if (step === 'note') return this.showNote();
		if (step === 'reset') return this.resetScore();
		if (!this.kept) return;
		const played = pressStep(this.kept, step, Date.now());
		this.kept = played.kept;
		this.show(played);
	}

	// the kept state follows the model: teams and design flow in, a changed rule or mode starts again
	private syncAdded(m: SetupModel): void {
		const sport = m.game.sport;
		if (!isAdded(sport)) return;
		const setup = addedSetup(sport);
		this.kept = syncKept(this.kept, setup, addedRules(m.game, sport), shownTeams(m), m.game.design);
		const mode = setup.modeOf(addedRules(m.game, sport));
		if (mode) this.frame.dataset.mode = mode;
		else delete this.frame.dataset.mode;
	}

	update(m: SetupModel): void {
		this.model = m;
		if (m.game.sport !== this.sport) this.switchSport(m.game.sport);
		this.syncAdded(m);
		const s = this.state();
		if (!s) return;
		if (!this.bug || this.bug.design !== s.design) {
			this.bug?.destroy();
			this.bug = mountBug(this.stage, s, { animate: false });
		} else this.bug.render(s, Date.now());
		this.renderKeys(s);
	}

	three(team: Team): void {
		const from = this.sample[team];
		this.sample = { ...this.sample, [team]: from + 3 };
		const s = this.state();
		if (!s || !this.bug) return;
		this.bug.render(s, Date.now());
		this.bug.play({ type: 'scored', team, from, to: from + 3 }, s);
		this.renderKeys(s);
	}

	// the real reducer makes the goal or card, so the sample and the callout agree
	soccer(a: Action): void {
		const before = this.base();
		if (before?.sport !== 'soccer' || !this.bug) return;
		const { state, events } = reduceSoccer(before, a, Date.now());
		this.sample = { home: state.scores.home.score, away: state.scores.away.score, awayReds: state.scores.away.reds };
		const s = this.state();
		if (!s) return;
		this.bug.render(s, Date.now());
		events.forEach((e) => this.bug?.play(e, s));
		this.renderKeys(s);
	}

	resetScore(): void {
		this.sample = sampleFor(this.sport);
		this.kept = null; // an added sport starts again from sample()
		this.redraw();
	}

	private renderKeys(s: GameState): void {
		const now = Date.now();
		const defs: KeyDef[] = isAdded(this.sport) ? addedSetup(this.sport).keys : KEYS[this.sport];
		this.keys.replaceChildren(...defs.map(([kind, set, text]) => {
			const img = Object.assign(h('img', 's-key'), { src: renderKeySvg(keySpecFor(kind, set, s, now)), alt: text });
			return h('figure', 's-keyfig', img, h('figcaption', '', text));
		}));
	}
}

export function bugPreview(): Preview {
	return new BugPreview();
}
