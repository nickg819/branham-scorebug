import type { TeamInfo } from '../shared/types';
import { darkShade, ensureWhiteText } from './colors';
import type { Remembered } from './remembered';

// Built-in presets: every school with a varsity game at Branham in the sports the bug covers (MaxPreps, Dec. 20, 2026).
// 2026-27, plus 2025-26 for the spring sports.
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
}

const W = '#ffffff';

export const PRESETS: Preset[] = [
	{ id: 'palo-alto', name: 'PALO ALTO', short: 'PALY', school: 'Palo Alto High', mascot: 'Vikings', city: 'Palo Alto',
		colors: ['#206808', W], plate: '#206808', accent: W },
	{ id: 'leigh', name: 'LEIGH', short: 'LEI', school: 'Leigh High', mascot: 'Longhorns', city: 'San Jose',
		colors: ['#fcb713', '#00824b'], plate: '#00824b', accent: '#fcb713' },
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
	{ id: 'san-mateo', name: 'SAN MATEO', short: 'SM', school: 'San Mateo High', mascot: 'Bearcats', city: 'San Mateo',
		colors: ['#eb562a', '#000000'], plate: '#eb562a', accent: W },
	{ id: 'santa-clara', name: 'SANTA CLARA', short: 'SCL', school: 'Santa Clara High', mascot: 'Bruins', city: 'Santa Clara',
		colors: ['#0090ff', '#ffb000'], plate: '#0090ff', accent: '#ffb000' },
	{ id: 'andrew-hill', name: 'ANDREW HILL', short: 'AH', school: 'Andrew P. Hill High', mascot: 'Falcons', city: 'San Jose',
		colors: ['#000000', '#fbb426', '#57585c'], plate: '#57585c', accent: '#fbb426' },
	{ id: 'james-lick', name: 'JAMES LICK', short: 'JL', school: 'James Lick High', mascot: 'Comets', city: 'San Jose',
		colors: ['#336633', W, '#000000'], plate: '#336633', accent: W },
	{ id: 'watsonville', name: 'WATSONVILLE', short: 'WAT', school: 'Watsonville High', mascot: 'Wildcatz', city: 'Watsonville',
		colors: ['#020925', '#f2bc2a'], plate: '#f2bc2a', accent: W },
	{ id: 'presentation', name: 'PRESENTATION', short: 'PRES', school: 'Presentation High', mascot: 'Panthers', city: 'San Jose',
		colors: ['#1e3bff', '#dcb100'], plate: '#1e3bff', accent: '#dcb100' },
	{ id: 'los-altos', name: 'LOS ALTOS', short: 'LA', school: 'Los Altos High', mascot: 'Eagles', city: 'Los Altos',
		colors: ['#0057b8', '#003979', W], plate: '#0057b8', accent: W },
	{ id: 'evergreen-valley', name: 'EVERGREEN VALLEY', short: 'EV', school: 'Evergreen Valley High', mascot: 'Cougars', city: 'San Jose',
		colors: ['#007373', '#000000', W], plate: '#007373', accent: W },
	{ id: 'gunn', name: 'GUNN', short: 'GUNN', school: 'Henry M. Gunn High', mascot: 'Titans', city: 'Palo Alto',
		colors: ['#cc0033', '#000000', W], plate: '#cc0033', accent: W },
	{ id: 'hillsdale', name: 'HILLSDALE', short: 'HIL', school: 'Hillsdale High', mascot: 'Knights', city: 'San Mateo',
		colors: ['#06274c', '#7abbe8', '#cc023f'], plate: '#7abbe8', accent: W },
	{ id: 'oak-grove', name: 'OAK GROVE', short: 'OG', school: 'Oak Grove High', mascot: 'Eagles', city: 'San Jose',
		colors: ['#15295a', '#ffc50d'], plate: '#ffc50d', accent: W },
	{ id: 'monterey', name: 'MONTEREY', short: 'MON', school: 'Monterey High', mascot: 'Toreadors', city: 'Monterey',
		colors: ['#05683a', '#ffc519'], plate: '#05683a', accent: '#ffc519' },
	{ id: 'archbishop-mitty', name: 'MITTY', short: 'AM', school: 'Archbishop Mitty High', mascot: 'Monarchs', city: 'San Jose',
		colors: ['#000000', '#a2926b'], plate: '#a2926b', accent: W },
	{ id: 'mountain-view', name: 'MOUNTAIN VIEW', short: 'MV', school: 'Mountain View High', mascot: 'Spartans', city: 'Mountain View',
		colors: ['#1e2a1e', '#ffc50c'], plate: '#ffc50c', accent: W },
	{ id: 'homestead', name: 'HOMESTEAD', short: 'HOM', school: 'Homestead High', mascot: 'Mustangs', city: 'Cupertino',
		colors: ['#003d22', W], plate: '#003d22', accent: W },
	{ id: 'prospect', name: 'PROSPECT', short: 'PRO', school: 'Prospect High', mascot: 'Panthers', city: 'Saratoga',
		colors: ['#2359a7', '#e8c31b'], plate: '#2359a7', accent: '#e8c31b' },
	{ id: 'fremont', name: 'FREMONT', short: 'FRE', school: 'Fremont High', mascot: 'Firebirds', city: 'Sunnyvale',
		colors: ['#993333', W], plate: '#993333', accent: W },
	{ id: 'los-gatos', name: 'LOS GATOS', short: 'LG', school: 'Los Gatos High', mascot: 'Wildcats', city: 'Los Gatos',
		colors: ['#fd9206', '#000000'], plate: '#fd9206', accent: W },
	{ id: 'cupertino', name: 'CUPERTINO', short: 'CUP', school: 'Cupertino High', mascot: 'Pioneers', city: 'Cupertino',
		colors: ['#8c2a32', '#ffa622'], plate: '#8c2a32', accent: '#ffa622' },
];

export const presetLogoPath = (p: Preset): string => `opponents/logos/${p.id}.png`;

// plate colors go through the same readability rule as a color picked on the page
export function presetTeam(p: Preset): TeamInfo {
	const color = ensureWhiteText(p.plate);
	return { name: p.name, short: p.short, mascot: p.mascot.toUpperCase(), color, dark: darkShade(color), accent: p.accent, logo: null };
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
