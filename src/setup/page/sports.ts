import type { Sport } from '../../shared/types';

// a made-up moment for the preview; awayReds is ignored by sports without cards
export interface Sample {
	home: number;
	away: number;
	awayReds: number;
}

export interface SportInfo {
	id: Sport;
	label: string;
	sample: Sample;
}

// the setup page's sport list: add a sport here, then its rules block and preview actions
export const SPORTS: SportInfo[] = [
	{ id: 'basketball', label: 'Basketball', sample: { home: 42, away: 38, awayReds: 0 } },
	{ id: 'soccer', label: 'Soccer', sample: { home: 1, away: 0, awayReds: 0 } },
];

export function sportInfo(id: Sport): SportInfo {
	return SPORTS.find((s) => s.id === id) ?? SPORTS[0];
}

export const isSport = (v: string): v is Sport => SPORTS.some((s) => s.id === v);
