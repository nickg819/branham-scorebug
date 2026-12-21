export type Team = 'home' | 'away';
export type BonusMode = 'auto' | 'on' | 'off';
export type Design = 'b' | 'c';
export type TimeoutKind = '60' | '30';

export interface Rules {
	periods: number;
	periodMin: number;
	otMin: number;
	to60: number;
	to30: number;
	otTimeouts: number;
	bonusAt: number;
	foulReset: 'quarter' | 'half';
}

// logo is a hub URL like '/logos/away.png', or null for the initials circle
export interface TeamInfo {
	name: string;
	short: string;
	color: string;
	dark: string;
	accent: string;
	logo: string | null;
}

// logo is a path inside the pack folder, or null for the initials circle
export interface PackTeamInfo extends Omit<TeamInfo, 'logo'> {
	logo: 'logos/home.png' | 'logos/away.png' | null;
}

export interface GamePack {
	version: 1;
	sport: 'basketball';
	design: Design;
	title: string;
	rules: Rules;
	teams: Record<Team, PackTeamInfo>;
}

export interface TeamState {
	score: number;
	fouls: number;
	to60: number;
	to30: number;
	bonus: BonusMode;
}

// runningSince is a hub timestamp in ms, null when stopped
export interface Clock {
	remainingMs: number;
	runningSince: number | null;
}

// until is the hub timestamp when the note starts hiding, null when hidden
export interface Note {
	text: string;
	team: Team | 'none';
	until: number | null;
}

export type Sport = 'basketball' | 'soccer';

export interface CoreState {
	version: 1;
	sport: Sport;
	design: Design;
	teams: Record<Team, TeamInfo>;
	clock: Clock;
	visible: boolean;
	note: Note;
}

export interface BasketballState extends CoreState {
	sport: 'basketball';
	rules: Rules;
	scores: Record<Team, TeamState>;
	period: number;
}

// widened to a union of sports later
export type GameState = BasketballState;

export type Action =
	| { type: 'score'; team: Team; delta: number } | { type: 'setScore'; team: Team; value: number }
	| { type: 'foul'; team: Team; delta: number } | { type: 'setFouls'; team: Team; value: number }
	| { type: 'doubleFoul' } | { type: 'resetFouls' } | { type: 'bonus'; team: Team; mode: BonusMode }
	| { type: 'useTimeout'; team: Team; kind: TimeoutKind } | { type: 'giveTimeout'; team: Team; kind: TimeoutKind }
	| { type: 'clockToggle' } | { type: 'clockSet'; ms: number } | { type: 'clockNudge'; ms: number }
	| { type: 'period'; step: 1 | -1 } | { type: 'visible'; value?: boolean } | { type: 'replay' }
	| { type: 'design'; value: Design } | { type: 'note'; text: string; team: Team | 'none' } | { type: 'hideNote' }
	| { type: 'setting'; key: keyof Rules; value: number | string } | { type: 'nfhs' } | { type: 'resetGame' }
	| { type: 'tick' } | { type: 'loadPack' } | { type: 'dismissPack' };

export type GameEvent =
	| { type: 'scored'; team: Team; from: number; to: number } | { type: 'fouled'; team: Team } | { type: 'doubleFoul' }
	| { type: 'timeout'; team: Team; kind: TimeoutKind } | { type: 'periodChanged' } | { type: 'periodOver'; message: string }
	| { type: 'enter' } | { type: 'exit' };

// serverNow lets pages correct for clock skew; pendingPack and packErrors are filled by the pack watcher
export interface HubMeta {
	serverNow: number;
	pendingPack: { title: string } | null;
	packErrors: string[];
}

export type HubMessage =
	| { kind: 'state'; state: GameState; meta: HubMeta }
	| { kind: 'event'; event: GameEvent };
