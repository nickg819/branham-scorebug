import { BB_DEFAULTS } from '../../shared/baseball/constants';
import { presetFor } from '../../shared/baseball/rules';
import type { BaseballRules, BbMode } from '../../shared/baseball/types';
import type { GameType } from '../../shared/types';

export type Rules = BaseballRules;
type NumKey = Exclude<keyof Rules, 'mode' | 'gameType' | 'autoLine'>;

// a rule number as the page shows it; 0 turns a run rule, the tiebreaker or the pitch limit off
export const ruleFields = (mode: BbMode): Array<{ key: NumKey; label: string }> => [
	{ key: 'innings', label: 'Innings' },
	{ key: 'rr1Runs', label: 'Run rule: runs ahead (0 is off)' },
	{ key: 'rr1Inn', label: 'Run rule: from inning' },
	{ key: 'rr2Runs', label: 'Second run rule: runs ahead (0 is off)' },
	{ key: 'rr2Inn', label: 'Second run rule: from inning' },
	{ key: 'tbInn', label: 'Tiebreaker from inning (0 is off)' },
	...(mode === 'baseball' ? [{ key: 'pitchLimit' as const, label: 'Pitch limit (0 is off)' }] : []),
];

// the Level choice, kept here because rules do not hold it and a preset would otherwise undo it
let level = '';

// varsity throws 110 and the younger levels 90; None leaves the limit alone
export function levelPitchLimit(name: string): number | null {
	if (name === 'Varsity') return 110;
	return ['JV', 'Frosh-Soph', 'Freshman'].includes(name) ? 90 : null;
}

// the preset for a mode and game type; the Level sets the pitch limit in baseball only
function loaded(r: Rules, mode: BbMode, gameType: GameType): Rules {
	const preset = presetFor(mode, gameType);
	const limit = mode === 'baseball' ? levelPitchLimit(level) : null;
	return { ...r, mode, gameType, ...preset, pitchLimit: limit ?? preset.pitchLimit };
}

export const setGameType = (r: Rules, gameType: GameType): Rules => loaded(r, r.mode, gameType);

const isMode = (v: string): v is BbMode => v === 'baseball' || v === 'softball';

export function freshRules(): Rules {
	level = '';
	return { ...BB_DEFAULTS };
}

export const setMode = (r: Rules, mode: string): Rules => (isMode(mode) ? loaded(r, mode, r.gameType) : r);

export function setLevel(r: Rules, name: string): Rules {
	level = name;
	const limit = r.mode === 'baseball' ? levelPitchLimit(name) : null;
	return limit === null ? r : { ...r, pitchLimit: limit };
}
