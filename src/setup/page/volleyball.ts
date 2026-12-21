import { ADDED } from '../../shared/added-sports';
import type { Action, Design, Team, TeamInfo } from '../../shared/types';
import { VB_CHOICES, VB_NFHS, VB_RANGES } from '../../shared/volleyball/constants';
import { newSet, phaseOf, target } from '../../shared/volleyball/rules';
import type { VbSet, VolleyballRules, VolleyballState } from '../../shared/volleyball/types';
import { h } from '../../web/control/dom';
import { needs, type KeyDef, type PreviewStep, type SportSetup } from './sport-setup';
import { btn, field, numInput, select } from './ui';

type NumKey = keyof typeof VB_RANGES;

const NUM_FIELDS: Array<{ key: NumKey; label: string }> = [
	{ key: 'setPts', label: 'Points per set' },
	{ key: 'decPts', label: 'Deciding set points' },
	{ key: 'cap', label: 'Cap past target (0 for none)' },
	{ key: 'toPerSet', label: 'Timeouts per set' },
	{ key: 'toSec', label: 'Timeout length (seconds)' },
	{ key: 'breakMin', label: 'Minutes between sets' },
	{ key: 'subsPerSet', label: 'Substitutions per set' },
];

const FORMAT_HINT = 'Varsity is best of 5, JV best of 3. The deciding set goes to 15.';

// Varsity plays best of 5; JV, Frosh-Soph and Freshman play best of 3
export function levelFormat(level: string): 3 | 5 | null {
	if (level === 'Varsity') return 5;
	return level === 'JV' || level === 'Frosh-Soph' || level === 'Freshman' ? 3 : null;
}

// a select over a rule's choices; the pick is stored as a number
function choice(key: 'bestOf' | 'winBy', labels: Record<number, string>, get: () => VolleyballRules, put: (r: VolleyballRules) => void): HTMLSelectElement {
	const el = select(VB_CHOICES[key].map((n): [string, string] => [String(n), labels[n]]), (v) => put({ ...get(), [key]: Number(v) }));
	el.value = String(get()[key]);
	return el;
}

function rulesBlock(get: () => VolleyballRules, put: (r: VolleyballRules) => void): HTMLElement {
	const format = choice('bestOf', { 3: 'Best of 3', 5: 'Best of 5' }, get, put);
	const winBy = choice('winBy', { 1: '1 point', 2: '2 points' }, get, put);
	const inputs = NUM_FIELDS.map((f) => ({
		...f,
		el: numInput({ range: VB_RANGES[f.key], get: () => get()[f.key], set: (v) => put({ ...get(), [f.key]: v }) }, () => undefined),
	}));
	const nfhs = btn('Use NFHS defaults', () => {
		put({ ...VB_NFHS, bestOf: get().bestOf });
		inputs.forEach((i) => { i.el.value = String(get()[i.key]); });
		winBy.value = String(get().winBy);
	});
	const nums = inputs.map((i) => field(i.label, i.el));
	return h('div', 's-rules', field('Match format', format, FORMAT_HINT), ...nums.slice(0, 2), field('Win by', winBy), ...nums.slice(2), h('div', 's-row', nfhs));
}

// set 1 to the visitors, set 2 to Branham: two finished sets inside the rules
function finished(r: VolleyballRules): VbSet[] {
	const lead = (n: number, cut: number): number => Math.max(0, n - cut);
	const log = (home: number, away: number): Team[] => [...Array<Team>(away).fill('away'), ...Array<Team>(home).fill('home')];
	return [
		{ ...newSet('home'), log: log(lead(r.setPts, 4), r.setPts) },
		{ ...newSet('away'), log: log(r.setPts, lead(r.setPts, 6)) },
	];
}

// Branham serving, ahead by two and still short of the set's target
function liveSet(r: VolleyballRules): VbSet {
	const home = Math.max(2, target(r, 2) - 6);
	const log: Team[] = [...Array<Team>(home - 2).fill('away'), ...Array<Team>(home).fill('home')];
	return { ...newSet('home'), log, to: { home: Math.min(1, r.toPerSet), away: 0 } };
}

// the prototype's moment: set 3 at 19-17 (9-7 when set 3 is the deciding set), sets 1-1, a Branham timeout used
function sample(rules: VolleyballRules, teams: Record<Team, TeamInfo>, design: Design): VolleyballState {
	const base = ADDED.volleyball.fresh(rules, teams, design);
	return { ...base, sets: [...finished(rules), liveSet(rules)], cur: 2 };
}

const MOST_RALLIES = 200;

// the points Branham needs to take the set, played on a copy; a break starts the next set first
function winSet(s: VolleyballState): Action[] {
	const step = (state: VolleyballState, a: Action): VolleyballState => ADDED.volleyball.reduce(state, a, 0).state;
	const actions: Action[] = [];
	let now = s;
	if (phaseOf(now) === 'break') {
		const next: Action = { type: 'period', step: 1 };
		actions.push(next);
		now = step(now, next);
	}
	while (phaseOf(now) === 'play' && actions.length < MOST_RALLIES) {
		const point: Action = { type: 'point', team: 'home' };
		actions.push(point);
		now = step(now, point);
	}
	return actions;
}

const point = (team: Team): PreviewStep<'volleyball'> => () => [{ type: 'point', team }];

const KEYS: KeyDef[] = [
	['score', { team: 'away', delta: 1 }, 'Opponent point'],
	['score', { team: 'home', delta: 1 }, 'Branham point'],
	['timeout', { team: 'home' }, 'Branham timeout'],
];

export const volleyballSetup: SportSetup<'volleyball'> = {
	id: 'volleyball',
	label: 'Volleyball',
	ready: true,
	hint: needs('Volleyball needs'),
	modes: [],
	modeOf: () => '',
	fresh: () => ({ ...VB_NFHS }),
	setMode: (r) => r,
	setLevel: (r, level) => {
		const bestOf = levelFormat(level);
		return bestOf ? { ...r, bestOf } : r;
	},
	rulesHint: '',
	block: rulesBlock,
	sample,
	buttons: [
		['Play entrance', 'entrance'],
		['Point opponent', point('away')],
		['Point Branham', point('home')],
		['Win set Branham', winSet],
		['Timeout opponent', () => [{ type: 'teamTimeout', team: 'away' }]],
		['Show note', 'note'],
		['Reset', 'reset'],
	],
	keys: KEYS,
};
