import type { TeamInfo } from '../../shared/types';
import { must } from './anim';

const MARGIN = 24; // px clear on both sides of a callout
const NAME_FLOOR = 24; // px; a name with no mascot shrinks no further

// CSS px; rects are divided by the page's scale, so the setup preview measures the same
function fits(c: HTMLElement): boolean {
	const shape = must('.shape', c);
	const box = shape.getBoundingClientRect();
	const scale = box.width / shape.offsetWidth || 1;
	const left = must('.ring', c).getBoundingClientRect().left - box.left;
	const right = box.right - must('.who', c).getBoundingClientRect().right;
	return Math.min(left, right) / scale > MARGIN - 1;
}

// a school name too long for its callout gives way to the mascot, or shrinks when there is none.
// call it once the callout is on the page, before it plays; other text in the line is left alone
export function fitCalloutName(c: HTMLElement, t: TeamInfo): void {
	const who = must('.who', c);
	if (who.textContent !== t.name || fits(c)) return;
	if (t.mascot) who.textContent = t.mascot;
	let size = parseFloat(getComputedStyle(who).fontSize);
	while (!fits(c) && size > NAME_FLOOR) who.style.fontSize = `${--size}px`;
}
