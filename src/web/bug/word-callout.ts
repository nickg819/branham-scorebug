import { GOAL_MS, WIPE_MS } from '../../shared/constants';
import type { TeamInfo } from '../../shared/types';
import { BACK, all, anim, must } from './anim';
import { wipeCallout } from './events';

// ms on screen including both wipes; the rest are start offsets
export interface CalloutTiming {
	ms: number;
	wipeMs: number;
	letterMs: number; // stagger between letters
	whoDelay: number;
	shineDelay: number;
}

export const GOAL_TIMING: CalloutTiming = { ms: GOAL_MS, wipeMs: WIPE_MS, letterMs: 70, whoDelay: 480, shineDelay: 760 };

// slab in the team colors: logo in a ring, the word one letter per cell, the line under it (always white)
export function buildWordCallout(t: TeamInfo, logo: HTMLElement, word: string, who: string): HTMLElement {
	const c = document.createElement('div');
	c.className = 'callout';
	c.style.setProperty('--tc', t.color);
	c.style.setProperty('--td', t.dark);
	c.innerHTML = '<div class="shape"><i class="shine"></i><span class="ring"></span>'
		+ '<span class="words"><span class="big"></span><span class="who"></span></span></div>';
	must('.ring', c).append(logo);
	// a plain space would collapse to no width in the flex row
	must('.big', c).append(...[...word].map((ch) => Object.assign(document.createElement('b'), { textContent: ch === ' ' ? '\u00a0' : ch })));
	must('.who', c).textContent = who;
	return c;
}

// the ring pops, the word drops in letter by letter, the line slides after, then one shine
export function playWordCallout(c: HTMLElement, timing: CalloutTiming): void {
	wipeCallout(c, timing.ms, timing.wipeMs);
	anim(must('.ring', c), [{ transform: 'scale(0) rotate(-14deg)' }, { transform: 'scale(1.15) rotate(3deg)', offset: 0.7 }, { transform: 'none' }],
		{ duration: 520, delay: 120, easing: 'ease-out' });
	all('.big b', c).forEach((b, i) => anim(b, [{ transform: 'translateY(-45%) scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }],
		{ duration: 420, delay: 200 + i * timing.letterMs, easing: BACK }));
	anim(must('.who', c), [{ transform: 'translateX(-24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: timing.whoDelay });
	anim(must('.shine', c), [{ transform: 'translateX(-120%)' }, { transform: 'translateX(320%)' }], { duration: 900, delay: timing.shineDelay, easing: 'ease-in-out' });
}
