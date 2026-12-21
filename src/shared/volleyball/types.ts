import type { CoreState, Design, PackTeamInfo, Team } from '../types';

export type VbCall = 'ace' | 'kill' | 'block';
export type VbCardKind = 'yellow' | 'red' | 'dq' | 'delayW' | 'delayP';
export type VbPhase = 'play' | 'break' | 'final';

export interface VolleyballRules {
	bestOf: 3 | 5;
	setPts: number;
	decPts: number;
	winBy: 1 | 2;
	// points past the target that end a set with any lead; 0 for none
	cap: number;
	toPerSet: number;
	toSec: number;
	breakMin: number;
	subsPerSet: number;
}

// log holds the winner of each rally in order; serve overrides the server a rally would give
export interface VbSet {
	first: Team;
	serve: Team | null;
	log: Team[];
	to: Record<Team, number>;
	subs: Record<Team, number>;
}

// pending is the player name typed in the dock for each team and not yet used
export interface VolleyballState extends CoreState {
	sport: 'volleyball';
	rules: VolleyballRules;
	sets: VbSet[];
	cur: number;
	timeout: Team | null;
	hist: 'auto' | 'on' | 'off';
	pending: Record<Team, string>;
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
