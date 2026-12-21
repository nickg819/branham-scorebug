import type { SportModule } from '../sport-module';
import { BB_PARSERS } from './parsers';
import { reduceBaseball } from './reducer';
import { freshBaseball } from './rules';

export const baseball: SportModule<'baseball'> = {
	parsers: BB_PARSERS,
	reduce: reduceBaseball,
	parsePack: null,
	fresh: freshBaseball,
	checkShape: () => undefined,
	restore: (s) => s,
};
