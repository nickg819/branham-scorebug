import type { CoreState, Design, PackTeamInfo, Team } from '../types';

// the rules, state, actions and events of baseball; replaced when the sport is built
export type BaseballRules = Record<string, never>;

export interface BaseballState extends CoreState {
	sport: 'baseball';
	rules: BaseballRules;
}

export interface BaseballPack {
	version: 2;
	sport: 'baseball';
	design: Design;
	title: string;
	rules: BaseballRules;
	teams: Record<Team, PackTeamInfo>;
}

export type BaseballAction = never;
export type BaseballEvent = never;
