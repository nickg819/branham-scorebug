import { coreHandlers, freshCore, runHandlers } from '../core';
import type { SportModule } from '../sport-module';
import type { FootballState } from './types';

const HANDLERS = coreHandlers<FootballState>();

export const football: SportModule<'football'> = {
	parsers: {},
	reduce: (s, a, now) => runHandlers(HANDLERS, s, a, now),
	parsePack: null,
	fresh: (rules, teams, design) => ({ ...freshCore('football', teams, design), rules }),
	checkShape: () => undefined,
	restore: (s) => s,
};
