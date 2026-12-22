import type { GameState } from '../../shared/types';
import { all, anim, EASE, must } from '../bug/anim';
import { fmtCountdown } from '../../shared/countdown';
import { h } from '../control/dom';
import { fitText } from '../bug/fit';
import { lowerEl, lowerKey, slateEl, slateKey, statEl, statKey, statOnAir } from './markup';

const HOUR_MS = 3_600_000;
const NAME_MIN = 36; // px

// whole seconds, rounded up: 1:02:05, 12:34, 0:09
export function countdownClock(ms: number): string {
	const hr = Math.floor(Math.ceil(ms / 1000) / 3600);
	return hr ? `${hr}:${fmtCountdown(ms - hr * HOUR_MS).padStart(5, '0')}` : fmtCountdown(ms);
}

// "COVERAGE BEGINS IN 12:34" until the start time; without one, or once it has passed, no number
export const countdownText = (startAt: number | null, now: number): string =>
	(startAt === null || startAt <= now ? 'COVERAGE BEGINS SHORTLY' : `COVERAGE BEGINS IN ${countdownClock(startAt - now)}`);

// the slates and lower thirds over the bug, in every sport and design; drawn only when what they show changes
export class ShowLayer {
	private readonly slate = h('div', 'show-slate');
	private readonly lower = h('div', 'show-lower');
	private readonly panel = h('div', 'show-panel');
	private readonly line = h('div', 'show-lower');
	private statShown = '';
	private slateShown = '';
	private lowerShown = '';
	private startAt: number | null = null;
	private countdown: HTMLElement | null = null;
	private version = String(Date.now());

	constructor(stage: HTMLElement) {
		stage.append(this.panel, this.lower, this.line, this.slate);
	}

	render(s: GameState, now: number): void {
		this.startAt = s.show.content.startAt;
		for (const el of [this.lower, this.line, this.panel]) el.dataset.design = s.design;
		this.drawSlate(s);
		this.drawLower(s);
		this.drawStat(s);
		this.tick(now);
	}

	// only the Starting soon card has a line that changes with time
	tick(now: number): void {
		if (!this.countdown) return;
		const text = countdownText(this.startAt, now);
		if (this.countdown.textContent !== text) this.countdown.textContent = text;
	}

	private drawSlate(s: GameState): void {
		const kind = s.show.slate;
		const key = kind ? slateKey(kind, s) : '';
		if (key === this.slateShown) return;
		this.slateShown = key;
		if (kind) this.slate.replaceChildren(slateEl(kind, s, this.version));
		all('.st-name', this.slate).forEach((el) => fitText(el, NAME_MIN));
		this.countdown = kind === 'starting' ? this.slate.querySelector<HTMLElement>('.sl-sub') : null;
		this.slate.classList.toggle('on', kind !== null);
	}

	private drawLower(s: GameState): void {
		const l = s.show.lower;
		const key = l ? lowerKey(l, s.show.content, s) : '';
		if (key === this.lowerShown) return;
		const wasUp = this.lowerShown !== '';
		this.lowerShown = key;
		if (!l) return void this.lower.classList.remove('on');
		this.lower.replaceChildren(lowerEl(l, s.show.content, s, this.version));
		if (wasUp) this.replay();
		this.lower.classList.add('on');
	}

	// one of the two is up at a time; the other goes down with its last drawing in place
	private drawStat(s: GameState): void {
		const view = statOnAir(s);
		const key = view ? statKey(s) : '';
		if (key === this.statShown) return;
		this.statShown = key;
		const form = view ? s.show.stat?.form : undefined;
		this.panel.classList.toggle('on', form === 'panel');
		this.line.classList.toggle('on', form === 'line');
		if (!view || !form) return;
		(form === 'panel' ? this.panel : this.line).replaceChildren(statEl(form, view, s.teams.home, this.version));
		if (form === 'panel') fitText(must('.ps-name', this.panel), NAME_MIN);
	}

	// a new lower third over one already up wipes in again
	private replay(): void {
		const box = must('.lt-box', this.lower);
		anim(box, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 420, easing: EASE });
	}
}
