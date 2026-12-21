import type { Design, Team, TeamInfo } from '../../shared/types';

export type Side = 'left' | 'right' | 'top' | 'bottom';

// Branham is always home: right plate in C, bottom row in B
export const SIDES: Record<Design, Record<Team, Side>> = {
	c: { away: 'left', home: 'right' },
	b: { away: 'top', home: 'bottom' },
};

// teams in DOM order: away first (left in C, top in B)
export const TEAM_ORDER: readonly Team[] = ['away', 'home'];

export const sideOf = (design: Design, team: Team): Side => SIDES[design][team];

// B shows short names in a box that grows to hold them; C shows full names
export const nameIn = (design: Design, t: TeamInfo): string => (design === 'b' ? t.short : t.name);

// note bar sweep origin: the side of the team it is about, or 'none'
export const noteSide = (design: Design, team: Team | null): Side | 'none' => (team ? sideOf(design, team) : 'none');
