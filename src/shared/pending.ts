import type { Team } from './types';

// pending is the player name typed in the dock for each team and not yet used
export interface PendingNames {
	pending: Record<Team, string>;
}

export const setPending = <S extends PendingNames>(s: S, team: Team, text: string): S => ({ ...s, pending: { ...s.pending, [team]: text } });

// the action's own name wins, else the team's pending name; either way pending is cleared
export function takeName<S extends PendingNames>(s: S, team: Team, typed: string): { name: string; state: S } {
	const own = typed.trim();
	return { name: (own || s.pending[team].trim()).toUpperCase(), state: setPending(s, team, '') };
}
