import { coreHandlers, freshCore, runHandlers } from '../core';
import type { SportModule } from '../sport-module';
import type { VolleyballState } from './types';

const HANDLERS = coreHandlers<VolleyballState>();

export const volleyball: SportModule<'volleyball'> = {
	parsers: {},
	reduce: (s, a, now) => runHandlers(HANDLERS, s, a, now),
	parsePack: null,
	fresh: (rules, teams, design) => ({ ...freshCore('volleyball', teams, design), rules }),
	checkShape: () => undefined,
	restore: (s) => s,
};
