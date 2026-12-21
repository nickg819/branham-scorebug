import { baseball } from './baseball/module';
import { football } from './football/module';
import type { SportModule } from './sport-module';
import type { AddedSport, SportState } from './types';
import { volleyball } from './volleyball/module';

export const ADDED: { [K in AddedSport]: SportModule<K> } = { volleyball, baseball, football };

export const isAdded = (sport: unknown): sport is AddedSport => typeof sport === 'string' && Object.hasOwn(ADDED, sport);

export type AddedState = SportState<AddedSport>;
export const isAddedState = (s: { sport: string }): s is AddedState => isAdded(s.sport);

// TypeScript cannot match ADDED[sport] to a state of that sport, so callers get the module with the sports unioned
export const addedModule = (sport: AddedSport): SportModule<AddedSport> => ADDED[sport] as SportModule<AddedSport>;
