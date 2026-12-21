import { baseball } from '../../shared/baseball/module';
import { endReason, freshBaseball } from '../../shared/baseball/rules';
import type { BaseballState } from '../../shared/baseball/types';
import type { Action } from '../../shared/types';
import { baseballBlock } from './baseball-block';
import { freshRules, setLevel, setMode } from './baseball-rules';
import { needs, type KeyDef, type PreviewStep, type SportSetup } from './sport-setup';

const MAX_STEPS = 8;

// plays real actions until done(); each step is one the reducer takes from any phase
function until(s: BaseballState, done: (c: BaseballState) => boolean, next: (c: BaseballState) => Action): Action[] {
	const actions: Action[] = [];
	for (let c = s; !done(c) && actions.length < MAX_STEPS;) {
		const a = next(c);
		actions.push(a);
		c = baseball.reduce(c, a, 0).state;
	}
	return actions;
}

// FINAL goes back to the break; a break or a half in play moves on to the next half
const nextStep = (c: BaseballState): Action => (c.phase === 'final' ? { type: 'final' } : { type: 'period', step: 1 });
const out: Action = { type: 'play', kind: 'out', player: '' };

// the home half in play, from wherever the sample has gone
const toBranham = (s: BaseballState): Action[] => until(s, (c) => c.phase === 'play' && c.half === 'bottom', nextStep);

// three outs, starting a fresh half first when the last one ended
function thirdOut(s: BaseballState): Action[] {
	const start = s.phase === 'play' ? [] : until(s, (c) => c.phase === 'play', nextStep);
	const from = start.reduce((c, a) => baseball.reduce(c, a, 0).state, s);
	return [...start, ...Array.from({ length: 3 - from.outs }, () => out)];
}

const spent = (s: BaseballState): boolean => s.phase === 'final' || (s.phase === 'break' && endReason(s) !== null);

// a finished sample, or a break the next half would end it from, starts a new game first, so each button does what its label says
function live(make: (s: BaseballState) => Action[]): PreviewStep<'baseball'> {
	return (s) => {
		if (!spent(s)) return make(s);
		const reset: Action = { type: 'resetGame' };
		return [reset, ...make(baseball.reduce(s, reset, 0).state)];
	};
}

const BUTTONS: Array<[string, PreviewStep<'baseball'>]> = [
	['Play entrance', 'entrance'],
	['Strike', live(() => [{ type: 'pitch', kind: 'strike' }])],
	['Single', live(() => [{ type: 'play', kind: 'single', player: '' }])],
	['Home run Branham', live((s) => [...toBranham(s), { type: 'play', kind: 'hr', player: '' }])],
	['Third out', live(thirdOut)],
	['Show line score', live(() => [{ type: 'lineScore', on: true }])],
	['Show note', 'note'],
	['Reset', 'reset'],
];

const KEYS: KeyDef[] = [
	['pitch', { pitch: 'ball' }, 'Ball'],
	['pitch', { pitch: 'strike' }, 'Strike'],
	['score', { team: 'home', delta: 1 }, 'Branham run'],
];

export const baseballSetup: SportSetup<'baseball'> = {
	id: 'baseball',
	label: 'Baseball',
	ready: true,
	hint: needs('Baseball and softball need'),
	modes: [{ mode: 'baseball', label: 'Baseball' }, { mode: 'softball', label: 'Softball' }],
	modeOf: (r) => r.mode,
	fresh: freshRules,
	setMode,
	setLevel,
	rulesHint: 'CCS presets. A rule set to 0 is off.',
	block: baseballBlock,
	// the demo game of the prototype: bottom of the 4th, Branham 3-2, one out, runners on first and third, 2-1
	sample: (rules, teams, design) => {
		const s = freshBaseball({ ...rules }, teams, design);
		const home = { line: [1, 0, 2, 0], hits: 6, errors: 0, pitcher: { name: '22 J. SMITH', pitches: 61 } };
		const away = { line: [0, 2, 0, 0], hits: 4, errors: 1, pitcher: { name: '14 A. LEE', pitches: 58 } };
		return { ...s, inning: 4, half: 'bottom', balls: 2, strikes: 1, outs: 1, bases: [true, false, true], scores: { home, away } };
	},
	buttons: BUTTONS,
	keys: KEYS,
};
