import type { TeamInfo } from '../../../shared/types';
import { must } from '../anim';
import { shrinkUntil } from '../fit';

const MARGIN = 24; // px clear at both ends of the callout
const LINE_FLOOR = 14; // px; holds the longest name a pack allows

const isPlural = (mascot: string): boolean => /[^S]S$|Z$/.test(mascot);

// 'EVERGREEN VALLEY WINS 25-21' -> 'COUGARS WIN 25-21'; null with no mascot to put in place of the name
export function mascotLine(who: string, t: Pick<TeamInfo, 'name' | 'mascot'>): string | null {
	const name = t.name.toUpperCase();
	if (!t.mascot || !who.startsWith(name)) return null;
	const mascot = t.mascot.toUpperCase();
	const rest = who.slice(name.length);
	return mascot + (isPlural(mascot) ? rest.replace(/^ WINS /, ' WIN ') : rest);
}

// layout boxes, not rects: the parts are already animating in, and offsets ignore transforms
function fits(c: HTMLElement): boolean {
	const who = must('.who', c);
	const right = must('.shape', c).offsetWidth - who.offsetLeft - who.offsetWidth;
	return Math.min(must('.ring', c).offsetLeft, right) >= MARGIN;
}

// runs fn with every transition under el at its end, then lets them play on
function atRest(el: Element, fn: () => void): void {
	const running = el.getAnimations({ subtree: true }).filter((a) => a instanceof CSSTransition);
	const times = running.map((a) => a.currentTime);
	running.forEach((a) => { a.currentTime = a.effect?.getComputedTiming().endTime ?? null; });
	fn();
	running.forEach((a, i) => { a.currentTime = times[i]; });
}

// fits the line of the callout in root. B's box is still widening for the set scores, so it is measured at its full width
export const fitWonLine = (root: HTMLElement, t: TeamInfo): void => atRest(root, () => fitLine(must('.callout', root), t));

// in full, else with the mascot in place of the school name, else smaller; never cut off
function fitLine(c: HTMLElement, t: TeamInfo): void {
	if (fits(c)) return;
	const who = must('.who', c);
	who.textContent = mascotLine(who.textContent ?? '', t) ?? who.textContent;
	shrinkUntil(who, LINE_FLOOR, () => fits(c));
}
