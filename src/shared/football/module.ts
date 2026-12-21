import type { SportModule } from '../sport-module';
import { checkFootballShape, parseFootballPack } from './pack';
import { freshFootball } from './periods';
import { footballParsers } from './parsers';
import { reduceFootball } from './reducer';

export const football: SportModule<'football'> = {
	parsers: footballParsers,
	reduce: reduceFootball,
	parsePack: parseFootballPack,
	fresh: freshFootball,
	checkShape: checkFootballShape,
	restore: (s) => s,
};
