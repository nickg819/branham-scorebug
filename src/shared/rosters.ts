import type { Sport } from './types';

// value is what the bug shows ("24 K. TANGER", at most 22 characters); label is what the dropdown lists
export interface RosterPlayer {
	num: string;
	name: string;
	value: string;
	label: string;
}

// number and full name, as the school lists them
type Listed = [number, string];

function player([num, full]: Listed): RosterPlayer {
	const parts = full.trim().split(/\s+/);
	const last = parts.slice(1).join(' ') || parts[0];
	const initial = parts.length > 1 ? `${parts[0][0]}. ` : '';
	return { num: String(num), name: full, value: `${num} ${initial}${last}`.toUpperCase(), label: `#${num} ${full}` };
}

// Branham varsity boys basketball, 2026-27, from the school's MaxPreps roster (updated Dec 18, 2026)
const BOYS_BASKETBALL: Listed[] = [
	[0, 'Lamek Hagos'], [1, 'Vince Collins'], [2, 'Cameron Steinhauer'], [3, 'Owen Ikeda-Lee'], [4, 'Alton Windell'],
	[5, 'Ethan William'], [10, 'James Pfannenstiel'], [20, 'Josh Vietuu'], [22, 'Daven Stetson'], [24, 'Keegan Tanger'],
	[30, 'Jackson Short'], [32, 'Antonio Ocampo'], [41, 'Vihaan Saxena'], [42, 'Isaiah Reed'],
];

// Branham is always home, so a roster belongs to the home team
export const BRANHAM_ROSTERS: Partial<Record<Sport, readonly RosterPlayer[]>> = {
	basketball: BOYS_BASKETBALL.map(player),
};
