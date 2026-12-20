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

export interface GameState {
	version: 1;
	sport: 'basketball';
	design: Design;
	rules: Rules;
	teams: Record<Team, TeamInfo>;
	scores: Record<Team, TeamState>;
	period: number;
	clock: Clock;
	visible: boolean;
	note: Note;
}
