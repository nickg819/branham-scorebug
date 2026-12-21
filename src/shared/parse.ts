import { PLAYER_MAX } from './limits';
import type { Action, Team } from './types';

export type Obj = Record<string, unknown>;
export type Parser = (o: Obj) => Action | null;

const TEAMS: readonly string[] = ['home', 'away'];

export const int = (v: unknown, min: number, max: number): v is number =>
	typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
export const oneOf = (v: unknown, set: readonly string[]): v is string => typeof v === 'string' && set.includes(v);

export function withTeam(o: Obj, build: (t: Team) => Action | null): Action | null {
	return oneOf(o.team, TEAMS) ? build(o.team as Team) : null;
}

// goal and card names are trimmed; the pending 'player' name is kept as typed
export const name = (v: unknown): string | null => (typeof v === 'string' && v.trim().length <= PLAYER_MAX ? v.trim() : null);

// action types that carry nothing but their type; 'tick' is internal and never parsed
type Bare<A> = A extends { type: infer T } ? (keyof A extends 'type' ? T : never) : never;
export type SimpleType = Exclude<Bare<Action>, 'tick'>;

export const simple = (type: SimpleType): Parser => () => ({ type }) as Action;
