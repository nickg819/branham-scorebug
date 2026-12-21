import { HR_MS, K_MS } from '../../../shared/baseball/constants';
import { runs } from '../../../shared/baseball/rules';
import type { BaseballState } from '../../../shared/baseball/types';
import { NOTE_UP_MS, WIPE_MS } from '../../../shared/constants';
import { BACK, all, anim, must } from '../anim';
import type { CalloutTiming } from '../word-callout';

export const HR_TIMING: CalloutTiming = { ms: HR_MS, wipeMs: WIPE_MS, letterMs: 55, whoDelay: 560, shineDelay: 820 };

const RISE_MS = 420; // MID or END rises in
const SETTLE_MS = 600; // the diamond and count come back
const FLIP_MS = 380; // the arrow turns over

// ms until the line score may show; it reads the K from the hub's until, which is one stamp later after a strikeout
export function lineWait(line: BaseballState['line'], now: number): number {
	if (!line.on || line.until === null) return 0;
	return Math.min(K_MS, Math.max(0, line.until - NOTE_UP_MS - now));
}

// a run taken back, a move back from FINAL or runs changed after it: the message on air may no longer be true
export function isCorrection(prev: BaseballState | null, next: BaseballState): boolean {
	if (!prev) return false;
	const diffs = (['home', 'away'] as const).map((t) => runs(next, t) - runs(prev, t));
	return diffs.some((d) => d < 0) || (prev.phase === 'final' && (next.phase !== 'final' || diffs.some((d) => d > 0)));
}

// a K (backward when called) stamps over the game-state block, then lets it back
export function stampK(gs: HTMLElement, looking: boolean): Animation[] {
	const kst = must('.kst', gs);
	const face = looking ? 'scaleX(-1) ' : '';
	kst.classList.toggle('look', looking);
	return [
		anim(kst, [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], { duration: K_MS, easing: 'linear' }),
		anim(must('b', kst), [
			{ transform: `${face}scale(2.2)`, opacity: 0 }, { transform: `${face}scale(.92)`, opacity: 1, offset: 0.14 },
			{ transform: `${face}scale(1)`, offset: 0.22 }, { transform: `${face}scale(1)` },
		], { duration: K_MS, easing: 'ease-out' }),
	];
}

// third out: the inning rises back in as MID or END, and the cleared diamond and count settle
export function settleHalf(gs: HTMLElement, delay: number): Animation[] {
	return [
		anim(must('.inn', gs), [{ transform: 'translateY(55%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: RISE_MS, delay, easing: BACK }),
		...all('.dia-col, .cnt', gs).map((el) => anim(el, [{ opacity: 0.2 }, { opacity: 1 }], { duration: SETTLE_MS, delay })),
	];
}

// new half: the arrow turns over to the half now batting
export function flipHalf(gs: HTMLElement): void {
	anim(must('.inn', gs), [{ transform: 'rotateX(90deg)' }, { transform: 'none' }], { duration: FLIP_MS, easing: BACK });
}
