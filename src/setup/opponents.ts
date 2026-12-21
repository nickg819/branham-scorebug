import type { TeamInfo } from '../shared/types';
import { darkShade, ensureWhiteText } from './colors';
import type { Remembered } from './remembered';

// Built-in presets: every school Branham hosts in basketball and soccer, 2026-27 (MaxPreps, Dec. 20, 2026).
// Logos are transparent marks sized for the circle, in site/opponents/logos (scripts/prepare-opponent-logos.mjs).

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
	circle?: string; // a fixed circle color behind the logo, whatever the team colors are
}

const W = '#ffffff';

export const PRESETS: Preset[] = [
	{ id: 'palo-alto', name: 'PALO ALTO', short: 'PALY', school: 'Palo Alto High', mascot: 'Vikings', city: 'Palo Alto',
		colors: ['#206808', W], plate: '#206808', accent: W },
	{ id: 'leigh', name: 'LEIGH', short: 'LEI', school: 'Leigh High', mascot: 'Longhorns', city: 'San Jose',
		colors: ['#fcb713', '#00824b'], plate: '#00824b', accent: '#fcb713', circle: '#002a18' },
	{ id: 'san-jose', name: 'SAN JOSE', short: 'SJ', school: 'San Jose High', mascot: 'Bulldogs', city: 'San Jose',
		colors: ['#42090c', '#9a999a'], plate: '#42090c', accent: '#9a999a' },
	{ id: 'yerba-buena', name: 'YERBA BUENA', short: 'YB', school: 'Yerba Buena High', mascot: 'Warriors', city: 'San Jose',
		colors: ['#285030', '#232421', '#b9bfbc'], plate: '#285030', accent: '#b9bfbc' },
	{ id: 'soquel', name: 'SOQUEL', short: 'SOQ', school: 'Soquel High', mascot: 'Knights', city: 'Soquel',
		colors: ['#00184d', '#f8b931'], plate: '#f8b931', accent: W },
	{ id: 'silver-creek', name: 'SILVER CREEK', short: 'SC', school: 'Silver Creek High', mascot: 'Raiders', city: 'San Jose',
		colors: ['#fd7000', '#000000'], plate: '#fd7000', accent: W },
	{ id: 'sobrato', name: 'SOBRATO', short: 'SOB', school: 'Ann Sobrato High', mascot: 'Bulldogs', city: 'Morgan Hill',
		colors: ['#8f0018', '#000000', '#a7a6a6'], plate: '#8f0018', accent: '#a7a6a6' },
	{ id: 'live-oak', name: 'LIVE OAK', short: 'LO', school: 'Live Oak High', mascot: 'Acorns', city: 'Morgan Hill',
		colors: ['#50913f', '#f9eb49', '#0a0a0b'], plate: '#50913f', accent: '#f9eb49' },
	{ id: 'independence', name: 'INDEPENDENCE', short: 'IND', school: 'Independence High', mascot: '76ers', city: 'San Jose',
		colors: ['#e81820', '#283090', '#702020'], plate: '#e81820', accent: '#283090' },
	{ id: 'leland', name: 'LELAND', short: 'LEL', school: 'Leland High', mascot: 'Chargers', city: 'San Jose',
		colors: ['#002048', '#80b8e0', '#f8d000'], plate: '#80b8e0', accent: '#f8d000' },
	{ id: 'king-city', name: 'KING CITY', short: 'KC', school: 'King City High', mascot: 'Mustangs', city: 'King City',
		colors: ['#0750f1', W], plate: '#0750f1', accent: W },
	{ id: 'overfelt', name: 'OVERFELT', short: 'OVF', school: 'William C. Overfelt High', mascot: 'Royals', city: 'San Jose',
		colors: ['#003048', '#b01018'], plate: '#b01018', accent: '#003048' },
	{ id: 'pioneer', name: 'PIONEER', short: 'PIO', school: 'Pioneer High', mascot: 'Mustangs', city: 'San Jose',
		colors: ['#024a8f', '#bbbfc4'], plate: '#024a8f', accent: '#bbbfc4' },
	{ id: 'del-mar', name: 'DEL MAR', short: 'DM', school: 'Del Mar High', mascot: 'Dons', city: 'San Jose',
		colors: ['#000000', '#f4b543'], plate: '#f4b543', accent: W },
	{ id: 'westmont', name: 'WESTMONT', short: 'WHS', school: 'Westmont High', mascot: 'Warriors', city: 'Campbell',
		colors: ['#d02030', '#010102'], plate: '#d02030', accent: W },
	{ id: 'milpitas', name: 'MILPITAS', short: 'MIL', school: 'Milpitas High', mascot: 'Trojans', city: 'Milpitas',
		colors: ['#171b2b', '#f8de83'], plate: '#f8de83', accent: W },
	{ id: 'hollister', name: 'HOLLISTER', short: 'HOL', school: 'Hollister High', mascot: 'Haybalers', city: 'Hollister',
		colors: ['#c80030', W], plate: '#c80030', accent: W },
	{ id: 'gilroy', name: 'GILROY', short: 'GIL', school: 'Gilroy High', mascot: 'Mustangs', city: 'Gilroy',
		colors: ['#013399', W], plate: '#013399', accent: W },
	{ id: 'santa-teresa', name: 'SANTA TERESA', short: 'ST', school: 'Santa Teresa High', mascot: 'Saints', city: 'San Jose',
		colors: ['#3a5a93', '#ff7f00'], plate: '#3a5a93', accent: '#ff7f00' },
	{ id: 'christopher', name: 'CHRISTOPHER', short: 'CHR', school: 'Christopher High', mascot: 'Cougars', city: 'Gilroy',
		colors: ['#008898', '#d0a868', '#231f20'], plate: '#008898', accent: '#d0a868' },
	{ id: 'lincoln', name: 'LINCOLN', short: 'LIN', school: 'Abraham Lincoln High', mascot: 'Lions', city: 'San Jose',
		colors: ['#074699', '#cebf5f'], plate: '#074699', accent: '#cebf5f' },
	{ id: 'menlo-atherton', name: 'MENLO-ATHERTON', short: 'MA', school: 'Menlo-Atherton High', mascot: 'Bears', city: 'Atherton',
		colors: ['#551927', '#fbb412'], plate: '#551927', accent: '#fbb412' },
	{ id: 'willow-glen', name: 'WILLOW GLEN', short: 'WG', school: 'Willow Glen High', mascot: 'Rams', city: 'San Jose',
		colors: ['#a9152b', '#fec64f'], plate: '#a9152b', accent: '#fec64f' },
	{ id: 'piedmont-hills', name: 'PIEDMONT HILLS', short: 'PH', school: 'Piedmont Hills High', mascot: 'Pirates', city: 'San Jose',
		colors: ['#000000', W, '#8f0018'], plate: '#8f0018', accent: W },
];

export const presetLogoPath = (p: Preset): string => `opponents/logos/${p.id}.png`;

// plate colors go through the same readability rule as a color picked on the page
export function presetTeam(p: Preset): TeamInfo {
	const color = ensureWhiteText(p.plate);
	return { name: p.name, short: p.short, color, dark: darkShade(color), accent: p.accent, logo: null };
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
export function opponentChoices(presets: Preset[], saved: Remembered[]): Choices {
	const byName = new Map(saved.map((r) => [nameKey(r.team.name), r]));
	const presetRows = [...presets].sort((a, b) => a.name.localeCompare(b.name)).map((p): Choice => {
		const label = titleCase(p.name);
		const mine = byName.get(nameKey(p.name));
		return mine ? { kind: 'saved', saved: mine, label } : { kind: 'preset', preset: p, label };
	});
	const taken = new Set(presets.map((p) => nameKey(p.name)));
	const savedRows = saved.filter((r) => !taken.has(nameKey(r.team.name))).map((r): Choice => ({ kind: 'saved', saved: r, label: r.team.name }));
	return { presets: presetRows, saved: savedRows };
}
