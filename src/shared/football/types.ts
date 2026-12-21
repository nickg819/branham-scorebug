import type { CoreState, Design, PackTeamInfo, Team } from '../types';

export type FootballMode = 'football' | 'flag';
export type BallPhase = 'kickoff' | 'downs' | 'freekick' | 'try1' | 'try2';

// p is yards from the offense's own goal line; ltg is the line to gain in the same yards
export interface Ball {
	off: Team;
	p: number;
	ltg: number;
	down: 1 | 2 | 3 | 4;
	phase: BallPhase;
}

export interface FootballRules {
	mode: FootballMode;
	qtrMin: number;
	htMin: number;
	toPerHalf: number;
	otTimeouts: number;
	overtime: boolean;
	otSpot: number;
	twoPtFrom: number;
	mercyPts: number;
	mercyFrom: 'q4' | 'h2' | 'last2';
}

export type FbPeriod = 'Q1' | 'Q2' | 'HT' | 'Q3' | 'Q4' | `OT${number}` | 'FT';

export interface FootballState extends CoreState {
	sport: 'football';
	rules: FootballRules;
	period: FbPeriod;
	scores: Record<Team, { score: number; to: number }>;
	ball: Ball;
	flag: boolean;
	rc: { mode: 'auto' | 'on' | 'off'; latched: boolean };
	lastScorer: Team | null;
	downBar: boolean;
	pending: Record<Team, string>;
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
