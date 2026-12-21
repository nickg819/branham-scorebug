import { SHORT_MAX } from '../shared/limits';

const SCHOOL_KIND = /^(SCHOOL|ACADEMY|PREP|PREPARATORY)$/; // the last word already says what kind of school it is

const upper = (s: string): string => s.trim().toUpperCase().replace(/\s+/g, ' ');
const withoutHigh = (s: string): string => s.replace(/ (HIGH SCHOOL|HIGH|HS)$/, '');

function initials(school: string): string {
	const words = withoutHigh(school).split(/[\s-]+/).map((w) => w.replace(/[^A-Z0-9]/g, '')).filter(Boolean);
	const letters = words.map((w) => w[0]).join('');
	return SCHOOL_KIND.test(words.at(-1) ?? '') ? letters : `${letters}HS`;
}

// a name under 7 characters (SHORT_MAX) is its own short name: 'LEIGH'.
// Longer ones use the full school name's initials: 'ST. FRANCIS' -> 'SFHS'
export function shortFromName(name: string, school = name): string {
	const shown = withoutHigh(upper(name));
	return shown.length <= SHORT_MAX ? shown : initials(upper(school)).slice(0, SHORT_MAX);
}
