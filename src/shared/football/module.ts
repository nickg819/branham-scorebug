import type { SportModule } from '../sport-module';
import { freshFootball } from './periods';
import { footballParsers } from './parsers';
import { reduceFootball } from './reducer';

export const football: SportModule<'football'> = {
	parsers: footballParsers,
	reduce: reduceFootball,
	parsePack: null,
	fresh: freshFootball,
	checkShape: () => undefined,
	restore: (s) => s,
};
