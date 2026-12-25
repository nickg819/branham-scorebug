import type { CardLayout, LayoutView, SavedLayouts } from './layout';
import type { BaseballAction, BaseballEvent, BaseballPack, BaseballState } from './baseball/types';
import type { FootballAction, FootballEvent, FootballPack, FootballState } from './football/types';
import type { LowerKind, ShowContent, ShowState, SlateKind } from './show';
import type { StatForm, StatRow } from './stats';
import type { VolleyballAction, VolleyballEvent, VolleyballPack, VolleyballState } from './volleyball/types';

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
	mascot?: string; // stands in for a name too long for a callout
	color: string;
	dark: string;
	accent: string;
	logo: string | null;
}

// logo is a path inside the pack folder, or null for the initials circle
export interface PackTeamInfo extends Omit<TeamInfo, 'logo'> {
	logo: 'logos/home.png' | 'logos/away.png' | null;
}

export interface BasketballPack {
	version: 1;
	sport: 'basketball';
	design: Design;
	title: string;
	rules: Rules;
	teams: Record<Team, PackTeamInfo>;
}

export interface SoccerPack {
	version: 2;
	sport: 'soccer';
	design: Design;
	title: string;
	rules: SoccerRules;
	teams: Record<Team, PackTeamInfo>;
}

// every sport's pack may carry broadcast content; sponsor logos are paths inside the pack
export interface PackExtras {
	show?: ShowContent;
}

export type GamePack = (BasketballPack | SoccerPack | VolleyballPack | BaseballPack | FootballPack) & PackExtras;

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

export type AddedSport = 'volleyball' | 'baseball' | 'football';
export type Sport = 'basketball' | 'soccer' | AddedSport;
export type SportState<K extends Sport> = Extract<GameState, { sport: K }>;
export type SportPack<K extends Sport> = Extract<GamePack, { sport: K }>;

// a strip is one line of text, tied to a team or not, with symbols before it
export type Glyph = 'yellow' | 'red' | 'second' | 'flag';
export interface StripText {
	text: string;
	team: Team | null;
	glyphs: Glyph[];
}

export interface CoreState {
	version: 1;
	sport: Sport;
	design: Design;
	teams: Record<Team, TeamInfo>;
	clock: Clock;
	visible: boolean;
	note: Note;
	show: ShowState;
}

export interface BasketballState extends CoreState {
	sport: 'basketball';
	rules: Rules;
	scores: Record<Team, TeamState>;
	period: number;
	pending: Record<Team, string>; // the player picked in the dock for the next basket or foul
}

export type GameType = 'regular' | 'playoff';
export type Kick = 'make' | 'miss';
export type CardKind = 'yellow' | 'second' | 'red';

export interface SoccerRules {
	gameType: GameType;
	halfMin: number;
	htMin: number;
	otMin: number;
	otPeriods: number;
}

// reds counts players sent off; pk lists the team's kicks in order
export interface SoccerTeamState {
	score: number;
	yellows: number;
	reds: number;
	pk: Kick[];
}

export type PeriodKind = 'play' | 'halftime' | 'break' | 'pk' | 'final';

// ot is the overtime number for play periods inside overtime
export interface PeriodDef {
	id: string;
	label: string;
	kind: PeriodKind;
	ot?: number;
}

// pending is the player name typed in the dock for each team and not yet used
export interface SoccerState extends CoreState {
	sport: 'soccer';
	rules: SoccerRules;
	scores: Record<Team, SoccerTeamState>;
	period: string;
	pkFirst: Team | null;
	pending: Record<Team, string>;
}

export type GameState = BasketballState | SoccerState | VolleyballState | BaseballState | FootballState;

export type Action =
	| { type: 'score'; team: Team; delta: number } | { type: 'setScore'; team: Team; value: number }
	| { type: 'foul'; team: Team; delta: number } | { type: 'setFouls'; team: Team; value: number }
	| { type: 'doubleFoul' } | { type: 'resetFouls' } | { type: 'bonus'; team: Team; mode: BonusMode }
	| { type: 'useTimeout'; team: Team; kind: TimeoutKind } | { type: 'giveTimeout'; team: Team; kind: TimeoutKind }
	| { type: 'clockToggle' } | { type: 'clockSet'; ms: number } | { type: 'clockNudge'; ms: number }
	| { type: 'period'; step: 1 | -1 } | { type: 'visible'; value?: boolean } | { type: 'replay' }
	| { type: 'design'; value: Design } | { type: 'note'; text: string; team: Team | 'none' } | { type: 'hideNote' } | { type: 'horn' }
	| { type: 'setting'; key: keyof Rules; value: number | string } | { type: 'nfhs' } | { type: 'resetGame' }
	| { type: 'tick' } | { type: 'loadPack' } | { type: 'dismissPack' } | { type: 'startSport'; sport: Sport }
	| { type: 'goal'; team: Team; player: string } | { type: 'card'; team: Team; kind: CardKind; player: string; coach: boolean }
	| { type: 'uncard'; team: Team; kind: 'yellow' | 'red' } | { type: 'pk'; team: Team; result: Kick } | { type: 'pkUndo'; team: Team }
	| { type: 'setPeriod'; id: string } | { type: 'final' } | { type: 'player'; team: Team; player: string }
	| { type: 'soccerSetting'; key: keyof SoccerRules; value: number | string }
	| { type: 'teamTimeout'; team: Team } | { type: 'teamTimeoutBack'; team: Team }
	| { type: 'slate'; kind: SlateKind } | { type: 'lower'; kind: LowerKind } | { type: 'skipMessage' } | { type: 'clearShow' }
	| { type: 'addMessage'; text: string; show: boolean } | { type: 'removeMessage'; index: number }
	| { type: 'setAnnouncer'; name: string }
	| { type: 'showStat'; form: StatForm; player: string; topic: string }
	| { type: 'saveStats'; sport: Sport; rows: StatRow[] } | { type: 'clearStats' } | { type: 'autoCards'; value: boolean } | { type: 'winter'; value: boolean }
	| { type: 'layout'; sport: Sport; view: LayoutView; columns: CardLayout | null } // null: back to the usual one
	| VolleyballAction | BaseballAction | FootballAction;

export type GameEvent =
	| { type: 'scored'; team: Team; from: number; to: number; player?: string } | { type: 'fouled'; team: Team; player?: string } | { type: 'doubleFoul' }
	| { type: 'timeout'; team: Team; kind: TimeoutKind } | { type: 'periodChanged' } | { type: 'periodOver'; message: string }
	| { type: 'enter' } | { type: 'exit' } | { type: 'horn' }
	| { type: 'goal'; team: Team; from: number; to: number; player: string; minute: number | null }
	| { type: 'carded'; team: Team; kind: CardKind; player: string; coach: boolean; minute: number | null; playingWith: number | null }
	| { type: 'pkKick'; team: Team; index: number } | { type: 'final' }
	| { type: 'teamTimeout'; team: Team; left: number } | ({ type: 'strip' } & StripText)
	| VolleyballEvent | BaseballEvent | FootballEvent;

// serverNow lets pages correct for clock skew; pendingPack and packErrors are filled by the pack watcher
export interface HubMeta {
	serverNow: number;
	pendingPack: { title: string } | null;
	pendingSport: Sport | null;
	packErrors: string[];
	layouts: SavedLayouts; // where the control panel's cards are
	build: string; // the version of the bug and control pages; a page open since before an update reloads
}

export type HubMessage =
	| { kind: 'state'; state: GameState; meta: HubMeta }
	| { kind: 'event'; event: GameEvent };
