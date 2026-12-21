import { coreHandlers, runHandlers } from '../core';
import type { SportModule } from '../sport-module';
import { freshBaseball } from './rules';
import type { BaseballState } from './types';

const HANDLERS = coreHandlers<BaseballState>();

export const baseball: SportModule<'baseball'> = {
	parsers: {},
	reduce: (s, a, now) => runHandlers(HANDLERS, s, a, now),
	parsePack: null,
	fresh: freshBaseball,
	checkShape: () => undefined,
	restore: (s) => s,
};
