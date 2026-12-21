import type { SportModule } from '../sport-module';
import { checkBaseballShape, parseBaseballPack } from './pack';
import { BB_PARSERS } from './parsers';
import { reduceBaseball } from './reducer';
import { freshBaseball } from './rules';

export const baseball: SportModule<'baseball'> = {
	parsers: BB_PARSERS,
	reduce: reduceBaseball,
	parsePack: parseBaseballPack,
	fresh: freshBaseball,
	checkShape: checkBaseballShape,
	// the line score comes back hidden, like the note
	restore: (s) => ({ ...s, line: { on: false, until: null } }),
};
