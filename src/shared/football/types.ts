import type { CoreState, Design, PackTeamInfo, StripText, Team } from '../types';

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
	rc: { mode: RcMode; latched: boolean };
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

export type PenaltyResult = 'enforce' | 'declined' | 'offsetting' | 'pickedUp';
export type RcMode = 'auto' | 'on' | 'off';

export type FootballAction =
	| { type: 'touchdown'; team: Team; player: string }
	| { type: 'fieldGoal'; team: Team; player: string }
	| { type: 'safety'; team: Team; player: string }
	| { type: 'tryKind'; points: 1 | 2 } | { type: 'tryResult'; good: boolean; player: string; points?: 1 | 2 } // points: the kind of try, when it is not the one on the field
	| { type: 'receive'; team: Team; yard: number } // after a kick: the team's series at its own yard line
	| { type: 'possession'; team: Team } | { type: 'down'; down: 1 | 2 | 3 | 4 } | { type: 'toGo'; yards: number }
	| { type: 'spot'; side: Team; yard: number; first: boolean } | { type: 'gain'; yards: number }
	| { type: 'firstDown' } | { type: 'nextDown' } | { type: 'turnover'; kind: 'interception' | 'fumble' }
	| { type: 'kickoff' } | { type: 'otSeries' } | { type: 'comeback' } | { type: 'flag'; on: boolean | null }
	| { type: 'penalty'; result: PenaltyResult; name: string; yards: number; team: Team; effect: 'none' | 'af' | 'lod' }
	| { type: 'twoMinute' } | { type: 'runningClock'; mode: RcMode } | { type: 'setQuarter'; id: FbPeriod }
	| { type: 'footballSetting'; key: keyof FootballRules; value: number | string | boolean } | { type: 'footballMode'; mode: FootballMode }
	| { type: 'downBar'; on: boolean | null };

export type FootballEvent =
	| { type: 'fbScore'; team: Team; from: number; to: number; word: 'TOUCHDOWN' | 'FIELD GOAL' | 'SAFETY' | null; strip: StripText; then?: StripText } // then: shown after strip, when the score starts the running clock
	| { type: 'hero'; text: string; team: Team | null; ms: number } | { type: 'possessionPop' };
