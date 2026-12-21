import { coreHandlers, freshCore, runHandlers } from '../core';
import type { SportModule } from '../sport-module';
import type { BaseballState } from './types';

const HANDLERS = coreHandlers<BaseballState>();

export const baseball: SportModule<'baseball'> = {
	parsers: {},
	reduce: (s, a, now) => runHandlers(HANDLERS, s, a, now),
	parsePack: null,
	fresh: (rules, teams, design) => ({ ...freshCore('baseball', teams, design), rules }),
	checkShape: () => undefined,
	restore: (s) => s,
};
