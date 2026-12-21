import { coreHandlers, runHandlers } from '../core';
import type { SportModule } from '../sport-module';
import { freshFootball } from './periods';
import type { FootballState } from './types';

const HANDLERS = coreHandlers<FootballState>();

export const football: SportModule<'football'> = {
	parsers: {},
	reduce: (s, a, now) => runHandlers(HANDLERS, s, a, now),
	parsePack: null,
	fresh: freshFootball,
	checkShape: () => undefined,
	restore: (s) => s,
};
