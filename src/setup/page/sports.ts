import { isAdded } from '../../shared/added-sports';
import type { AddedSport, Sport } from '../../shared/types';
import { baseballSetup } from './baseball';
import { footballSetup } from './football';
import type { SportSetup } from './sport-setup';
import { volleyballSetup } from './volleyball';

// a made-up moment for the preview; awayReds is ignored by sports without cards
export interface Sample {
	home: number;
	away: number;
	awayReds: number;
}

export interface SportInfo {
	id: 'basketball' | 'soccer';
	label: string;
	sample: Sample;
}

// the two built-in sports; the others are described by SETUPS
export const SPORTS: SportInfo[] = [
	{ id: 'basketball', label: 'Basketball', sample: { home: 42, away: 38, awayReds: 0 } },
	{ id: 'soccer', label: 'Soccer', sample: { home: 1, away: 0, awayReds: 0 } },
];

// each added sport's page parts live in its own file; the sport joins the dropdown when ready is true
export const SETUPS: { [K in AddedSport]: SportSetup<K> } = {
	volleyball: volleyballSetup,
	baseball: baseballSetup,
	football: footballSetup,
};

// TypeScript cannot match SETUPS[sport] to a rules type of that sport, so callers get the setup with the sports unioned
export const addedSetup = (sport: AddedSport): SportSetup<AddedSport> => SETUPS[sport] as unknown as SportSetup<AddedSport>;

export function sportInfo(id: Sport): SportInfo {
	return SPORTS.find((s) => s.id === id) ?? SPORTS[0];
}

const ORDER: Sport[] = ['basketball', 'soccer', 'football', 'volleyball', 'baseball'];

// one line of the Sport dropdown; softball and flag football are modes of baseball and football
export interface SportChoice {
	id: string;
	sport: Sport;
	mode: string; // '' for a sport without modes
	label: string;
}

function choicesOf(sport: Sport): SportChoice[] {
	if (!isAdded(sport)) return [{ id: sport, sport, mode: '', label: sportInfo(sport).label }];
	const { ready, modes, label } = SETUPS[sport];
	if (!ready) return [];
	return modes.length ? modes.map((m) => ({ id: m.mode, sport, mode: m.mode, label: m.label })) : [{ id: sport, sport, mode: '', label }];
}

// the Sport dropdown: built sports only, in this order
export const sportChoices = (): SportChoice[] => ORDER.flatMap(choicesOf);

const NFHS_HINT = 'NFHS defaults. Change them for JV or tournament rules.';

export const rulesHint = (sport: Sport): string => (isAdded(sport) ? SETUPS[sport].rulesHint : NFHS_HINT);
