import { NOTE_UP_MS } from '../../shared/constants';
import { reduceSoccer } from '../../shared/soccer/reducer';
import type { Action, GameState, Team } from '../../shared/types';
import { keySpecFor, renderKeySvg, type KeyKind, type KeySettings } from '../../plugin/keys';
import { type ScoreBug, mountBug } from '../../web/bug/bug';
import { h } from '../../web/control/dom';
import { previewState, sampleFor, type Sample, type SetupModel } from './model';
import type { OfferedSport } from './sports';
import { btn } from './ui';

const STAGE_W = 1920;
const SAMPLE_NOTE = 'Senior night';
type KeyDef = [KeyKind, KeySettings, string];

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

const BUTTONS: Record<OfferedSport, [string, (c: Ctl) => void][]> = {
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

const KEYS: Record<OfferedSport, KeyDef[]> = {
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
	private sport: OfferedSport = 'basketball';
	private sample: Sample = sampleFor('basketball');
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
		this.actions.replaceChildren(...BUTTONS[this.sport].map(([text, run]) => btn(text, () => run(this))));
	}

	private base(): GameState | null {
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
	private switchSport(sport: OfferedSport): void {
		this.bug?.destroy();
		this.bug = null;
		this.sport = sport;
		this.sample = sampleFor(sport);
		this.frame.dataset.sport = sport;
		this.setButtons();
	}

	update(m: SetupModel): void {
		this.model = m;
		if (m.game.sport !== this.sport) this.switchSport(m.game.sport);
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
		this.redraw();
	}

	private renderKeys(s: GameState): void {
		const now = Date.now();
		this.keys.replaceChildren(...KEYS[this.sport].map(([kind, set, text]) => {
			const img = Object.assign(h('img', 's-key'), { src: renderKeySvg(keySpecFor(kind, set, s, now)), alt: text });
			return h('figure', 's-keyfig', img, h('figcaption', '', text));
		}));
	}
}

export function bugPreview(): Preview {
	return new BugPreview();
}
