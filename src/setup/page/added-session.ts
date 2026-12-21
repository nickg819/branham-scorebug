import { addedModule } from '../../shared/added-sports';
import type { Action, AddedSport, Design, GameEvent, SportState, Team, TeamInfo } from '../../shared/types';
import type { RulesOf, SportSetup } from './sport-setup';

// what the preview keeps for an added sport: the whole state, played forward by its buttons
export interface Kept {
	rulesKey: string; // the rules the state started from; a change means start again
	state: SportState<AddedSport>;
}

export interface Played {
	kept: Kept;
	events: GameEvent[];
}

type Teams = Record<Team, TeamInfo>;
const keyOf = (rules: RulesOf<AddedSport>): string => JSON.stringify(rules);

export const startKept = (setup: SportSetup<AddedSport>, rules: RulesOf<AddedSport>, teams: Teams, design: Design): Kept =>
	({ rulesKey: keyOf(rules), state: setup.sample(rules, teams, design) });

// new team names, colors, logos or design go into the kept state; a changed rule or mode starts again
export function syncKept(kept: Kept | null, setup: SportSetup<AddedSport>, rules: RulesOf<AddedSport>, teams: Teams, design: Design): Kept {
	if (!kept || kept.rulesKey !== keyOf(rules)) return startKept(setup, rules, teams, design);
	return { ...kept, state: { ...kept.state, teams, design } };
}

// each action goes through the sport's reducer; the events come back in order
function run(kept: Kept, actions: Action[], now: number): Played {
	const sport = addedModule(kept.state.sport);
	let state = kept.state;
	const events: GameEvent[] = [];
	for (const a of actions) {
		const r = sport.reduce(state, a, now);
		state = r.state;
		events.push(...r.events);
	}
	return { kept: { ...kept, state }, events };
}

export function pressStep(kept: Kept, step: (s: SportState<AddedSport>) => Action[], now: number): Played {
	return run(kept, step(kept.state), now);
}

// the preview's own clock: a timeout counts down, a message expires
export const tickKept = (kept: Kept, now: number): Played => run(kept, [{ type: 'tick' }], now);
