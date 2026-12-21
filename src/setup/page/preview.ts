import { NOTE_UP_MS } from '../../shared/constants';
import type { BasketballState, Team } from '../../shared/types';
import { keySpecFor, renderKeySvg, type KeyKind, type KeySettings } from '../../plugin/keys';
import { type ScoreBug, mountBug } from '../../web/bug/bug';
import { h } from '../../web/control/dom';
import { previewState, type SampleScore, type SetupModel } from './model';
import { btn } from './ui';

const STAGE_W = 1920;
const SAMPLE_NOTE = 'Senior night';
const KEYS: [KeyKind, KeySettings, string][] = [
	['score', { team: 'away', delta: 2 }, 'Opponent score'],
	['score', { team: 'home', delta: 2 }, 'Branham score'],
	['foul', { team: 'away', delta: 1 }, 'Opponent foul'],
];

export interface Preview {
	root: HTMLElement;
	keysRoot: HTMLElement;
	update(m: SetupModel): void;
}

// the real bug renderer on a 1920 x 1080 stage, scaled to the frame's width
class BugPreview implements Preview {
	readonly root: HTMLElement;
	readonly keysRoot: HTMLElement;
	private readonly frame = h('div', 's-frame');
	private readonly stage = h('div', 's-stage');
	private readonly keys = h('div', 's-keys');
	private bug: ScoreBug | null = null;
	private model: SetupModel | null = null;
	private score: SampleScore = { home: 42, away: 38 };
	private noteUntil: number | null = null; // the sample note, timed as the hub times one on air
	private noteTimer = 0;

	constructor() {
		this.frame.append(this.stage);
		new ResizeObserver(() => this.fit()).observe(this.frame);
		const actions = h('div', 's-row',
			btn('Play entrance', () => this.bug?.enter()),
			btn('+3 opponent', () => this.three('away')),
			btn('+3 Branham', () => this.three('home')),
			btn('Show note', () => this.showNote()),
			btn('Reset score', () => this.resetScore()));
		this.root = h('div', 's-preview', this.frame, actions);
		this.keysRoot = h('div', 's-preview', h('h3', '', 'Stream Deck keys'), this.keys);
	}

	private fit(): void {
		this.stage.style.transform = `scale(${this.frame.clientWidth / STAGE_W})`;
	}

	private state(): BasketballState | null {
		if (!this.model) return null;
		const s = previewState(this.model, this.score);
		return this.noteUntil === null ? s : { ...s, note: { text: SAMPLE_NOTE, team: 'home', until: this.noteUntil } };
	}

	private redraw(): void {
		if (this.model) this.update(this.model);
	}

	// up for NOTE_UP_MS, then hidden; a second press restarts the hold, a design switch redraws it
	private showNote(): void {
		window.clearTimeout(this.noteTimer);
		this.noteUntil = Date.now() + NOTE_UP_MS;
		this.redraw();
		this.noteTimer = window.setTimeout(() => {
			this.noteUntil = null;
			this.redraw();
		}, NOTE_UP_MS);
	}

	update(m: SetupModel): void {
		this.model = m;
		const s = this.state();
		if (!s) return;
		if (!this.bug || this.bug.design !== s.design) {
			this.bug?.destroy();
			this.bug = mountBug(this.stage, s, { animate: false });
		} else this.bug.render(s, Date.now());
		this.renderKeys(s);
	}

	private three(team: Team): void {
		const from = this.score[team];
		this.score = { ...this.score, [team]: from + 3 };
		const s = this.state();
		if (!s || !this.bug) return;
		this.bug.render(s, Date.now());
		this.bug.play({ type: 'scored', team, from, to: from + 3 }, s);
		this.renderKeys(s);
	}

	private resetScore(): void {
		this.score = { home: 42, away: 38 };
		this.redraw();
	}

	private renderKeys(s: BasketballState): void {
		const now = Date.now();
		this.keys.replaceChildren(...KEYS.map(([kind, set, text]) => {
			const img = Object.assign(h('img', 's-key'), { src: renderKeySvg(keySpecFor(kind, set, s, now)), alt: text });
			return h('figure', 's-keyfig', img, h('figcaption', '', text));
		}));
	}
}

export function bugPreview(): Preview {
	return new BugPreview();
}
