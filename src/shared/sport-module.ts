import type { CoreResult } from './core';
import type { Obj, Parser } from './parse';
import type { Action, AddedSport, Design, SportPack, SportState, Team, TeamInfo } from './types';

// what a sport adds to the shared game; a sport branch replaces its own module and nothing shared
export interface SportModule<K extends AddedSport> {
	parsers: Record<string, Parser>;
	reduce(s: SportState<K>, a: Action, now: number): CoreResult<SportState<K>>;
	// null until the sport is built
	parsePack: ((raw: Obj, errors: string[]) => SportPack<K>) | null;
	fresh(rules: SportPack<K>['rules'], teams: Record<Team, TeamInfo>, design: Design): SportState<K>;
	// throws 'state.json has no ...'
	checkShape(s: SportState<K>): void;
	// runs after the shared clock and note step
	restore(s: SportState<K>): SportState<K>;
}
