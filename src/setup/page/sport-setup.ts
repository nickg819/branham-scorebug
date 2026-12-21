import type { KeyKind, KeySettings } from '../../plugin/keys';
import type { Action, AddedSport, Design, SportPack, SportState, Team, TeamInfo } from '../../shared/types';

export type RulesOf<K extends AddedSport> = SportPack<K>['rules'];
export type KeyDef = [KeyKind, KeySettings, string];

// a preview button: play the entrance, show the sample note, restart from sample(), or send actions
export type PreviewStep<K extends AddedSport> = 'entrance' | 'note' | 'reset' | ((s: SportState<K>) => Action[]);

// what the setup page needs from an added sport; a sport branch fills in its own file and nothing shared
export interface SportSetup<K extends AddedSport> {
	id: K;
	label: string;
	ready: boolean; // false keeps the sport out of the Sport dropdown
	hint: string; // under the Sport dropdown
	modes: Array<{ mode: string; label: string }>; // [] means no Mode dropdown; the first is the default
	modeOf(r: RulesOf<K>): string; // '' without modes
	fresh(): RulesOf<K>;
	setMode(r: RulesOf<K>, mode: string): RulesOf<K>;
	setLevel(r: RulesOf<K>, level: string): RulesOf<K>;
	rulesHint: string; // the line under the Rules heading
	block(get: () => RulesOf<K>, set: (r: RulesOf<K>) => void): HTMLElement; // set also redraws the preview
	sample(rules: RulesOf<K>, teams: Record<Team, TeamInfo>, design: Design): SportState<K>;
	buttons: Array<[string, PreviewStep<K>]>;
	keys: KeyDef[];
}

// the plugin version that first reads the added sports' packs
export const ADDED_PLUGIN = '1.2';
export const needs = (subject: string): string => `${subject} Branham Scorebug plugin ${ADDED_PLUGIN} or newer.`;
