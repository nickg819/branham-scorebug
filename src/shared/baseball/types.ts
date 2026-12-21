import type { CoreState, Design, GameType, PackTeamInfo, Team } from '../types';

export type BbMode = 'baseball' | 'softball';
export type Half = 'top' | 'bottom';
export type BbPhase = 'play' | 'break' | 'final';
export type EndedBy = 'run' | 'walkoff' | 'reg' | 'called';
export type Bases = [boolean, boolean, boolean];

export interface BaseballRules {
	mode: BbMode;
	gameType: GameType;
	innings: number;
	rr1Runs: number;
	rr1Inn: number;
	rr2Runs: number;
	rr2Inn: number;
	tbInn: number; // extra innings start with a runner on 2nd from this inning; 0 is never
	pitchLimit: number; // 0 is none
	autoLine: boolean;
}

export interface BaseballTeam {
	line: number[]; // runs by inning
	hits: number;
	errors: number;
	pitcher: { name: string; pitches: number };
}

export interface BaseballState extends CoreState {
	sport: 'baseball';
	rules: BaseballRules;
	inning: number;
	half: Half;
	phase: BbPhase;
	balls: number;
	strikes: number;
	outs: number;
	bases: Bases;
	endedBy: EndedBy | null;
	line: { on: boolean; until: number | null };
	scores: Record<Team, BaseballTeam>;
	pending: Record<Team, string>;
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
