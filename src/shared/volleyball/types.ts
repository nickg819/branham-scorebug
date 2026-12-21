import type { CoreState, Design, PackTeamInfo, Team } from '../types';

// the rules, state, actions and events of volleyball; replaced when the sport is built
export type VolleyballRules = Record<string, never>;

export interface VolleyballState extends CoreState {
	sport: 'volleyball';
	rules: VolleyballRules;
}

export interface VolleyballPack {
	version: 2;
	sport: 'volleyball';
	design: Design;
	title: string;
	rules: VolleyballRules;
	teams: Record<Team, PackTeamInfo>;
}

export type VolleyballAction = never;
export type VolleyballEvent = never;
