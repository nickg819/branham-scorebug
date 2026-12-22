import type { TeamInfo } from '../../shared/types';
import { must } from './anim';
import { shrinkUntil } from './fit';

const MARGIN = 24; // px clear on both sides of a callout
const NAME_FLOOR = 24; // px; a name with no mascot shrinks no further
const WORD_FLOOR = 40; // px; the big word, such as +6 TOUCHDOWN in the large design

// CSS px; rects are divided by the page's scale, so the setup preview measures the same
function fits(c: HTMLElement, part: '.who' | '.big'): boolean {
	const shape = must('.shape', c);
	const box = shape.getBoundingClientRect();
	const scale = box.width / shape.offsetWidth || 1;
	const left = must('.ring', c).getBoundingClientRect().left - box.left;
	const right = box.right - must(part, c).getBoundingClientRect().right;
	return Math.min(left, right) / scale > MARGIN - 1;
}

// a school name too long for its callout gives way to the mascot, or shrinks when there is none.
// other text in the line is left alone
function fitName(c: HTMLElement, t: TeamInfo): void {
	const who = must('.who', c);
	if (who.textContent !== t.name || fits(c, '.who')) return;
	if (t.mascot) who.textContent = t.mascot;
	shrinkUntil(who, NAME_FLOOR, () => fits(c, '.who'));
}

// puts a callout on the page with its word and name fitted; play it after
export function mountCallout(host: HTMLElement, c: HTMLElement, t: TeamInfo): void {
	host.appendChild(c);
	shrinkUntil(must('.big', c), WORD_FLOOR, () => fits(c, '.big'));
	fitName(c, t);
}
