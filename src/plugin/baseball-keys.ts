import { atBat, runs } from '../shared/baseball/rules';
import { innText, pitchLine } from '../shared/baseball/text';
import type { BaseballAction, BaseballState, PlayKind } from '../shared/baseball/types';
import {
	amount, forTeam, NEUTRAL, signed, spec, unitStep, useOne, WHITE, type Builder, type KeyKind, type KeySettings, type SportKeys,
} from './keyspec';

// the key kinds and settings of baseball and softball
export type BaseballKind = 'pitch' | 'play' | 'base' | 'countFix' | 'lineScore' | 'pitcher' | 'teamStat';
// inspectors save a select's value as text
export type BaseballSettings = {
	pitch?: 'ball' | 'strike' | 'foul' | 'looking';
	play?: PlayKind;
	base?: '1' | '2' | '3' | 'clear';
	fix?: 'ball-1' | 'strike-1' | 'out-1' | 'out+1';
	pitches?: 'show' | '1' | '-1';
	stat?: 'hits' | 'errors';
};

const GOLD = '#f5c518';
const RED = '#e0262f';

type PitchKind = NonNullable<BaseballSettings['pitch']>;
type Fix = NonNullable<BaseballSettings['fix']>;
type Field = Extract<BaseballAction, { type: 'countFix' }>['field'];

const PITCH_MAIN: Record<PitchKind, string> = { ball: 'BALL', strike: 'STRIKE', foul: 'FOUL', looking: 'CALLED K' };
const PLAY_MAIN: Record<PlayKind, string> = {
	out: 'OUT', single: 'SINGLE', double: 'DOUBLE', triple: 'TRIPLE', hr: 'HOME RUN',
	walk: 'WALK', ibb: 'INT WALK', hbp: 'HIT BY P', error: 'ON ERROR',
};
const BASE_MAIN: Record<string, string> = { 1: '1ST', 2: '2ND', 3: '3RD', clear: 'CLEAR' };
const FIXES: Record<Fix, { field: Field; delta: 1 | -1; top: string }> = {
	'ball-1': { field: 'balls', delta: -1, top: 'BALLS' },
	'strike-1': { field: 'strikes', delta: -1, top: 'STRIKES' },
	'out-1': { field: 'outs', delta: -1, top: 'OUTS' },
	'out+1': { field: 'outs', delta: 1, top: 'OUTS' },
};

const has = <K extends string>(table: Record<K, unknown>, key: unknown): key is K => typeof key === 'string' && Object.hasOwn(table, key);
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 'S'}`;

const score = forTeam<BaseballState>('SCORE', (t, set, s) => {
	const d = unitStep(set.delta);
	if (!d) return useOne('SCORE');
	return spec(s.teams[t].color, s.teams[t].short, signed(d), String(runs(s, t)));
});

const pitch: Builder<BaseballState> = (set, s) =>
	has(PITCH_MAIN, set.pitch) ? spec(NEUTRAL, plural(s.outs, 'OUT'), PITCH_MAIN[set.pitch], `${s.balls}-${s.strikes}`) : spec(NEUTRAL, 'PITCH', '?');

const play: Builder<BaseballState> = (set, s) => {
	if (!has(PLAY_MAIN, set.play)) return spec(NEUTRAL, 'PLAY', '?');
	const team = atBat(s);
	return spec(s.teams[team].color, s.teams[team].short, PLAY_MAIN[set.play]);
};

const base: Builder<BaseballState> = (set, s) => {
	if (!has(BASE_MAIN, set.base)) return spec(NEUTRAL, 'BASE', '?');
	const lit = set.base !== 'clear' && s.bases[Number(set.base) - 1];
	return spec(NEUTRAL, 'RUNNER', BASE_MAIN[set.base], undefined, lit ? WHITE : undefined);
};

const countFix: Builder<BaseballState> = (set, s) => {
	if (!has(FIXES, set.fix)) return spec(NEUTRAL, 'FIX', '?');
	const f = FIXES[set.fix];
	return spec(NEUTRAL, f.top, signed(f.delta), String(s[f.field]));
};

const period: Builder<BaseballState> = (_set, s) => (s.phase === 'final' ? spec(NEUTRAL, 'INNING', innText(s)) : spec(NEUTRAL, 'INNING', 'NEXT', innText(s)));

const lineScore: Builder<BaseballState> = (_set, s) => spec(NEUTRAL, 'LINE', s.line.on ? 'SHOWN' : 'HIDDEN');

// null is the key that shows the pitcher
const pitchStep = (set: KeySettings): 1 | -1 | null => unitStep(set.pitches);

// gold near the pitch limit, red at it
const pitcher = forTeam<BaseballState>('PITCHER', (t, set, s) => {
	const { level } = pitchLine(s, t);
	const limit = s.rules.pitchLimit;
	const frame = level === 'at' ? RED : level === 'near' ? GOLD : undefined;
	const step = pitchStep(set);
	const { pitches } = s.scores[t].pitcher;
	const { color, short } = s.teams[t];
	if (step) return spec(color, `${short} PITCH`, signed(step), String(pitches), frame);
	return spec(color, short, 'PITCHER', limit ? `${pitches} OF ${limit}` : String(pitches), frame);
});

const teamStat = forTeam<BaseballState>('STAT', (t, set, s) => {
	const key = set.stat ?? 'hits';
	const d = unitStep(set.delta);
	if (!d) return useOne('STAT');
	return spec(s.teams[t].color, `${s.teams[t].short} ${key.toUpperCase()}`, signed(d), String(s.scores[t][key]));
});

function pitcherAction(set: KeySettings): unknown {
	const delta = pitchStep(set);
	return delta ? { type: 'pitches', team: set.team, delta } : { type: 'showPitcher', team: set.team };
}

function scoreAction(set: KeySettings): unknown {
	const delta = unitStep(set.delta);
	return delta && { type: 'score', team: set.team, delta };
}

function action(kind: KeyKind, set: KeySettings): unknown {
	switch (kind) {
		case 'score': return scoreAction(set);
		case 'pitch': return has(PITCH_MAIN, set.pitch) ? { type: 'pitch', kind: set.pitch } : null;
		case 'play': return has(PLAY_MAIN, set.play) ? { type: 'play', kind: set.play, player: '' } : null;
		case 'base': return set.base === 'clear' ? { type: 'clearBases' } : has(BASE_MAIN, set.base) ? { type: 'base', index: Number(set.base) - 1 } : null;
		case 'countFix': return has(FIXES, set.fix) ? { type: 'countFix', field: FIXES[set.fix].field, delta: FIXES[set.fix].delta } : null;
		case 'lineScore': return { type: 'lineScore', on: null };
		case 'pitcher': return pitcherAction(set);
		case 'teamStat': return { type: 'stat', team: set.team, key: set.stat ?? 'hits', delta: amount(set) };
		case 'period': return { type: 'period', step: 1 };
		case 'final': return { type: 'final' };
		default: return null;
	}
}

const final: Builder<BaseballState> = (_set, s) => spec(NEUTRAL, 'END GAME', 'FINAL', s.phase === 'final' ? 'UNDO' : undefined);

export const BASEBALL_KEYS: SportKeys<BaseballState> = {
	label: 'BASEBALL',
	faces: { score, pitch, play, base, countFix, period, final, lineScore, pitcher, teamStat },
	action,
	dryRun: true,
};
