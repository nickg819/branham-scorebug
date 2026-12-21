import type { TeamInfo } from '../shared/types';
import { darkShade, ensureWhiteText } from './colors';
import type { Remembered } from './remembered';

// Built-in presets: every school Branham hosts in basketball and soccer, 2026-27 (MaxPreps, Dec. 20, 2026).
// Logos are prepared PNGs in site/opponents/logos (scripts/prepare-opponent-logos.mjs).

export type Sport = 'Boys basketball' | 'Girls basketball' | 'Boys soccer' | 'Girls soccer';

export interface HomeGame {
	sport: Sport;
	date: string; // yyyy-mm-dd
}

export interface Preset {
	id: string;
	name: string; // as the bug shows it
	short: string;
	school: string;
	mascot: string;
	city: string;
	colors: string[]; // school colors as listed by the school
	plate: string; // the color the plate is built from; colors[0] unless it is black or clashes (see report)
	accent: string;
	games: HomeGame[];
}

const BB = 'Boys basketball', GB = 'Girls basketball', BS = 'Boys soccer', GS = 'Girls soccer';
const W = '#ffffff';

export const PRESETS: Preset[] = [
	{ id: 'palo-alto', name: 'PALO ALTO', short: 'PALY', school: 'Palo Alto High', mascot: 'Vikings', city: 'Palo Alto',
		colors: ['#206808', W], plate: '#206808', accent: W, games: [{ sport: BB, date: '2026-11-30' }] },
	{ id: 'leigh', name: 'LEIGH', short: 'LEI', school: 'Leigh High', mascot: 'Longhorns', city: 'San Jose',
		colors: ['#fcb713', '#00824b'], plate: '#00824b', accent: '#fcb713', games: [{ sport: BB, date: '2026-12-05' }, { sport: GS, date: '2027-02-11' }] },
	{ id: 'san-jose', name: 'SAN JOSE', short: 'SJ', school: 'San Jose High', mascot: 'Bulldogs', city: 'San Jose',
		colors: ['#42090c', '#9a999a'], plate: '#42090c', accent: '#9a999a', games: [{ sport: BB, date: '2026-12-07' }] },
	{ id: 'yerba-buena', name: 'YERBA BUENA', short: 'YB', school: 'Yerba Buena High', mascot: 'Warriors', city: 'San Jose',
		colors: ['#285030', '#232421', '#b9bfbc'], plate: '#285030', accent: '#b9bfbc', games: [{ sport: BB, date: '2027-01-02' }] },
	{ id: 'soquel', name: 'SOQUEL', short: 'SOQ', school: 'Soquel High', mascot: 'Knights', city: 'Soquel',
		colors: ['#00184d', '#f8b931'], plate: '#f8b931', accent: W, games: [{ sport: BB, date: '2027-01-05' }] },
	{ id: 'silver-creek', name: 'SILVER CREEK', short: 'SC', school: 'Silver Creek High', mascot: 'Raiders', city: 'San Jose',
		colors: ['#fd7000', '#000000'], plate: '#fd7000', accent: W, games: [{ sport: BB, date: '2027-01-15' }, { sport: GB, date: '2027-02-09' }] },
	{ id: 'sobrato', name: 'SOBRATO', short: 'SOB', school: 'Ann Sobrato High', mascot: 'Bulldogs', city: 'Morgan Hill',
		colors: ['#8f0018', '#000000', '#a7a6a6'], plate: '#8f0018', accent: '#a7a6a6',
		games: [{ sport: BB, date: '2027-01-20' }, { sport: GB, date: '2027-02-04' }, { sport: BS, date: '2027-01-29' }] },
	{ id: 'live-oak', name: 'LIVE OAK', short: 'LO', school: 'Live Oak High', mascot: 'Acorns', city: 'Morgan Hill',
		colors: ['#50913f', '#f9eb49', '#0a0a0b'], plate: '#50913f', accent: '#f9eb49', games: [{ sport: BB, date: '2027-01-29' }, { sport: BS, date: '2027-02-03' }] },
	{ id: 'independence', name: 'INDEPENDENCE', short: 'IND', school: 'Independence High', mascot: '76ers', city: 'San Jose',
		colors: ['#e81820', '#283090', '#702020'], plate: '#e81820', accent: '#283090', games: [{ sport: BB, date: '2027-02-10' }] },
	{ id: 'leland', name: 'LELAND', short: 'LEL', school: 'Leland High', mascot: 'Chargers', city: 'San Jose',
		colors: ['#002048', '#80b8e0', '#f8d000'], plate: '#80b8e0', accent: '#f8d000',
		games: [{ sport: BB, date: '2027-02-12' }, { sport: GB, date: '2027-01-26' }, { sport: GS, date: '2027-02-09' }] },
	{ id: 'king-city', name: 'KING CITY', short: 'KC', school: 'King City High', mascot: 'Mustangs', city: 'King City',
		colors: ['#0750f1', W], plate: '#0750f1', accent: W, games: [{ sport: GB, date: '2026-12-14' }] },
	{ id: 'overfelt', name: 'OVERFELT', short: 'OVF', school: 'William C. Overfelt High', mascot: 'Royals', city: 'San Jose',
		colors: ['#003048', '#b01018'], plate: '#b01018', accent: W, games: [{ sport: GB, date: '2027-01-06' }, { sport: BS, date: '2027-01-08' }] },
	{ id: 'pioneer', name: 'PIONEER', short: 'PIO', school: 'Pioneer High', mascot: 'Mustangs', city: 'San Jose',
		colors: ['#024a8f', '#bbbfc4'], plate: '#024a8f', accent: '#bbbfc4', games: [{ sport: GB, date: '2027-01-14' }, { sport: GS, date: '2027-01-30' }] },
	{ id: 'del-mar', name: 'DEL MAR', short: 'DM', school: 'Del Mar High', mascot: 'Dons', city: 'San Jose',
		colors: ['#000000', '#f4b543'], plate: '#f4b543', accent: W, games: [{ sport: GB, date: '2027-01-28' }] },
	{ id: 'westmont', name: 'WESTMONT', short: 'WHS', school: 'Westmont High', mascot: 'Warriors', city: 'Campbell',
		colors: ['#d02030', '#010102'], plate: '#d02030', accent: W, games: [{ sport: BS, date: '2026-12-02' }, { sport: GS, date: '2027-01-05' }] },
	{ id: 'milpitas', name: 'MILPITAS', short: 'MIL', school: 'Milpitas High', mascot: 'Trojans', city: 'Milpitas',
		colors: ['#171b2b', '#f8de83'], plate: '#f8de83', accent: W, games: [{ sport: BS, date: '2026-12-08' }] },
	{ id: 'hollister', name: 'HOLLISTER', short: 'HOL', school: 'Hollister High', mascot: 'Haybalers', city: 'Hollister',
		colors: ['#c80030', W], plate: '#c80030', accent: W, games: [{ sport: BS, date: '2026-12-10' }] },
	{ id: 'gilroy', name: 'GILROY', short: 'GIL', school: 'Gilroy High', mascot: 'Mustangs', city: 'Gilroy',
		colors: ['#013399', W], plate: '#013399', accent: W, games: [{ sport: BS, date: '2027-01-20' }, { sport: GS, date: '2027-01-14' }] },
	{ id: 'santa-teresa', name: 'SANTA TERESA', short: 'ST', school: 'Santa Teresa High', mascot: 'Saints', city: 'San Jose',
		colors: ['#3a5a93', '#ff7f00'], plate: '#3a5a93', accent: '#ff7f00', games: [{ sport: BS, date: '2027-01-27' }] },
	{ id: 'christopher', name: 'CHRISTOPHER', short: 'CHR', school: 'Christopher High', mascot: 'Cougars', city: 'Gilroy',
		colors: ['#008898', '#d0a868', '#231f20'], plate: '#008898', accent: '#d0a868', games: [{ sport: BS, date: '2027-02-10' }] },
	{ id: 'lincoln', name: 'LINCOLN', short: 'LIN', school: 'Abraham Lincoln High', mascot: 'Lions', city: 'San Jose',
		colors: ['#074699', '#cebf5f'], plate: '#074699', accent: '#cebf5f', games: [{ sport: GS, date: '2026-12-01' }] },
	{ id: 'menlo-atherton', name: 'MENLO-ATHERTON', short: 'MA', school: 'Menlo-Atherton High', mascot: 'Bears', city: 'Atherton',
		colors: ['#551927', '#fbb412'], plate: '#551927', accent: '#fbb412', games: [{ sport: GS, date: '2026-12-05' }] },
	{ id: 'willow-glen', name: 'WILLOW GLEN', short: 'WG', school: 'Willow Glen High', mascot: 'Rams', city: 'San Jose',
		colors: ['#a9152b', '#fec64f'], plate: '#a9152b', accent: '#fec64f', games: [{ sport: GS, date: '2027-01-12' }] },
	{ id: 'piedmont-hills', name: 'PIEDMONT HILLS', short: 'PH', school: 'Piedmont Hills High', mascot: 'Pirates', city: 'San Jose',
		colors: ['#000000', W, '#8f0018'], plate: '#8f0018', accent: W, games: [{ sport: GS, date: '2027-01-26' }] },
];

export const presetLogoPath = (p: Preset): string => `opponents/logos/${p.id}.png`;

// plate colors go through the same readability rule as a color picked on the page
export function presetTeam(p: Preset): TeamInfo {
	const color = ensureWhiteText(p.plate);
	return { name: p.name, short: p.short, color, dark: darkShade(color), accent: p.accent, logo: null };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 'Feb 9' for the first home game on or after `today` (yyyy-mm-dd); null once all are played
export function nextHomeDate(p: Preset, today: string): string | null {
	const next = p.games.map((g) => g.date).filter((d) => d >= today).sort()[0];
	return next ? `${MONTHS[Number(next.slice(5, 7)) - 1]} ${Number(next.slice(8, 10))}` : null;
}

// 'MENLO-ATHERTON' -> 'Menlo-Atherton'
const titleCase = (s: string): string => s.toLowerCase().replace(/(^|[\s-])\w/g, (m) => m.toUpperCase());

export type Choice = { label: string } & ({ kind: 'preset'; preset: Preset } | { kind: 'saved'; saved: Remembered });

export interface Choices {
	presets: Choice[];
	saved: Choice[];
}

const nameKey = (s: string): string => s.trim().toLowerCase();

// a saved team named like a preset takes the preset's row: it carries the operator's edits
export function opponentChoices(presets: Preset[], saved: Remembered[], today: string): Choices {
	const byName = new Map(saved.map((r) => [nameKey(r.team.name), r]));
	const presetRows = [...presets].sort((a, b) => a.name.localeCompare(b.name)).map((p): Choice => {
		const next = nextHomeDate(p, today);
		const label = next ? `${titleCase(p.name)} (${next})` : titleCase(p.name);
		const mine = byName.get(nameKey(p.name));
		return mine ? { kind: 'saved', saved: mine, label } : { kind: 'preset', preset: p, label };
	});
	const taken = new Set(presets.map((p) => nameKey(p.name)));
	const savedRows = saved.filter((r) => !taken.has(nameKey(r.team.name))).map((r): Choice => ({ kind: 'saved', saved: r, label: r.team.name }));
	return { presets: presetRows, saved: savedRows };
}
