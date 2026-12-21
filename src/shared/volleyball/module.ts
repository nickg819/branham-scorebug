import type { SportModule } from '../sport-module';
import { VOLLEYBALL_PARSERS } from './parsers';
import { reduceVolleyball } from './reducer';
import { freshVolleyball } from './rules';

export const volleyball: SportModule<'volleyball'> = {
	parsers: VOLLEYBALL_PARSERS,
	reduce: reduceVolleyball,
	parsePack: null,
	fresh: (rules, teams, design) => freshVolleyball(rules, teams, design),
	checkShape: () => undefined,
	restore: (s) => s,
};
