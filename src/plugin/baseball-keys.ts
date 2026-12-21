import { atBat, runs } from '../shared/baseball/rules';
import { innText, pitchLine } from '../shared/baseball/text';
import type { BaseballAction, BaseballState, PlayKind } from '../shared/baseball/types';
import {
	amount, forTeam, NEUTRAL, signed, spec, WHITE, type Builder, type KeyKind, type KeySettings, type SportKeys,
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

const PITCH_TOP: Record<PitchKind, string> = { ball: 'BALL', strike: 'STRIKE', foul: 'FOUL', looking: 'CALLED K' };
const PLAY_MAIN: Record<PlayKind, string> = {
	out: 'OUT', single: 'SINGLE', double: 'DOUBLE', triple: 'TRIPLE', hr: 'HOME RUN',
	walk: 'WALK', ibb: 'INT WALK', hbp: 'HIT BY P', error: 'ON ERROR',
};
const BASE_MAIN: Record<string, string> = { 1: '1ST', 2: '2ND', 3: '3RD', clear: 'CLEAR' };
const FIXES: Record<Fix, { field: Field; delta: 1 | -1; top: string; word: string }> = {
	'ball-1': { field: 'balls', delta: -1, top: 'BALL -1', word: 'BALL' },
	'strike-1': { field: 'strikes', delta: -1, top: 'STRIKE -1', word: 'STRIKE' },
	'out-1': { field: 'outs', delta: -1, top: 'OUT -1', word: 'OUT' },
	'out+1': { field: 'outs', delta: 1, top: 'OUT +1', word: 'OUT' },
};

const has = <K extends string>(table: Record<K, unknown>, key: unknown): key is K => typeof key === 'string' && Object.hasOwn(table, key);
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 'S'}`;

const score = forTeam<BaseballState>('SCORE', (t, set, s) => {
	const d = Number(set.delta);
	if (d !== 1 && d !== -1) return spec(NEUTRAL, 'SCORE', '?', 'USE +1/-1');
	return spec(s.teams[t].color, s.teams[t].short, String(runs(s, t)), signed(d));
});

const pitch: Builder<BaseballState> = (set, s) =>
	has(PITCH_TOP, set.pitch) ? spec(NEUTRAL, PITCH_TOP[set.pitch], `${s.balls}-${s.strikes}`, plural(s.outs, 'OUT')) : spec(NEUTRAL, 'PITCH', '?');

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
	return spec(NEUTRAL, f.top, plural(s[f.field], f.word));
};

const period: Builder<BaseballState> = (_set, s) => spec(NEUTRAL, 'PERIOD', innText(s), s.phase === 'final' ? undefined : 'NEXT');

const lineScore: Builder<BaseballState> = (_set, s) => spec(NEUTRAL, 'LINE', s.line.on ? 'SHOWN' : 'HIDDEN');

// 0 is the key that shows the pitcher
const pitchStep = (set: KeySettings): number => (set.pitches === '1' || set.pitches === '-1' ? Number(set.pitches) : 0);

// gold near the pitch limit, red at it
const pitcher = forTeam<BaseballState>('PITCHER', (t, set, s) => {
	const { level } = pitchLine(s, t);
	const limit = s.rules.pitchLimit;
	const frame = level === 'at' ? RED : level === 'near' ? GOLD : undefined;
	const step = pitchStep(set);
	const bottom = step ? `PITCH ${signed(step)}` : limit ? `OF ${limit}` : undefined;
	return spec(s.teams[t].color, `${s.teams[t].short} P`, String(s.scores[t].pitcher.pitches), bottom, frame);
});

const teamStat = forTeam<BaseballState>('STAT', (t, set, s) => {
	const key = set.stat ?? 'hits';
	const d = amount(set);
	if (d !== 1 && d !== -1) return spec(NEUTRAL, 'STAT', '?', 'USE +1/-1');
	return spec(s.teams[t].color, `${s.teams[t].short} ${key.toUpperCase()}`, String(s.scores[t][key]), signed(d));
});

const pitcherAction = (set: KeySettings): unknown =>
	(pitchStep(set) ? { type: 'pitches', team: set.team, delta: pitchStep(set) } : { type: 'showPitcher', team: set.team });

function scoreAction(set: KeySettings): unknown {
	const d = Number(set.delta);
	return set.delta !== undefined && (d === 1 || d === -1) ? { type: 'score', team: set.team, delta: d } : null;
}

function action(kind: KeyKind, set: KeySettings): unknown {
	switch (kind) {
		case 'score': return scoreAction(set);
		case 'pitch': return has(PITCH_TOP, set.pitch) ? { type: 'pitch', kind: set.pitch } : null;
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
