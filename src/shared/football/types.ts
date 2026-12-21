import type { CoreState, Design, PackTeamInfo, Team } from '../types';

// the rules, state, actions and events of football; replaced when the sport is built
export type FootballRules = Record<string, never>;

export interface FootballState extends CoreState {
	sport: 'football';
	rules: FootballRules;
}

export interface FootballPack {
	version: 2;
	sport: 'football';
	design: Design;
	title: string;
	rules: FootballRules;
	teams: Record<Team, PackTeamInfo>;
}

export type FootballAction = never;
export type FootballEvent = never;
