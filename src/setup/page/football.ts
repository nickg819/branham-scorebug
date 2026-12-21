import { ADDED } from '../../shared/added-sports';
import { FB_CIF, FB_RANGES } from '../../shared/football/constants';
import type { FootballMode, FootballRules, FootballState } from '../../shared/football/types';
import { h } from '../../web/control/dom';
import { needs, type KeyDef, type PreviewStep, type SportSetup } from './sport-setup';
import { btn, field, numInput, select } from './ui';

type NumKey = keyof typeof FB_RANGES;
type Teams = Parameters<typeof ADDED.football.fresh>[1];
type Design = Parameters<typeof ADDED.football.fresh>[2];

const LABELS: Record<NumKey, string> = {
	qtrMin: 'Minutes per quarter', htMin: 'Halftime minutes', toPerHalf: 'Timeouts per half', otTimeouts: 'Timeouts per overtime',
	otSpot: 'Overtime start (yards from the goal)', twoPtFrom: '2-point tries from overtime (0 never)', mercyPts: 'Running clock lead (0 off)',
};

const MERCY_FROM: [string, string][] = [['q4', 'In the 4th quarter'], ['h2', 'In the 2nd half'], ['last2', 'In the last 2 minutes']];

const cif = (mode: FootballMode): FootballRules => ({ ...FB_CIF[mode] });

const isMode = (m: string): m is FootballMode => m === 'football' || m === 'flag';

// the spec's moment: 2nd quarter, 6:42, 14-10, Branham ball 3rd and 4 on the Willow Glen 35 (the 24 on the 80-yard field)
function sample(rules: FootballRules, teams: Teams, design: Design): FootballState {
	const s = ADDED.football.fresh(rules, teams, design);
	const flag = rules.mode === 'flag';
	return {
		...s,
		period: 'Q2',
		clock: { remainingMs: Math.min(6 * 60000 + 42000, rules.qtrMin * 60000), runningSince: null },
		scores: { home: { score: 14, to: Math.min(2, rules.toPerHalf) }, away: { score: 10, to: rules.toPerHalf } },
		ball: { off: 'home', p: flag ? 56 : 65, ltg: flag ? 60 : 69, down: 3, phase: 'downs' },
	};
}

type Step = PreviewStep<'football'>;

const buttons: Array<[string, Step]> = [
	['Play entrance', 'entrance'],
	['Touchdown opponent', () => [{ type: 'touchdown', team: 'away', player: '' }]],
	['Touchdown Branham', () => [{ type: 'touchdown', team: 'home', player: '' }]],
	['Flag', () => [{ type: 'flag', on: null }]],
	['First down', () => [{ type: 'firstDown' }]],
	['Show note', 'note'],
	['Reset', 'reset'],
];

const keys: KeyDef[] = [
	['fbScore', { team: 'away', fbScore: 'touchdown' }, 'Opponent touchdown'],
	['fbScore', { team: 'home', fbScore: 'touchdown' }, 'Branham touchdown'],
	['downs', { downs: 'next' }, 'Next down'],
];

// the number fields, then the overtime and running clock choices
function ruleFields(get: () => FootballRules, set: (r: FootballRules) => void): { rows: HTMLElement[]; sync(): void } {
	const nums = (Object.keys(LABELS) as NumKey[]).map((key) => {
		let value = get()[key]; // numInput saves, then reports the change
		const { min, max } = FB_RANGES[key];
		const el = numInput({ range: [min, max], get: () => value, set: (v) => { value = v; } }, () => set({ ...get(), [key]: value }));
		return { key, el };
	});
	const overtime = select([['yes', 'Yes'], ['no', 'No']], (v) => set({ ...get(), overtime: v === 'yes' }));
	const from = select(MERCY_FROM, (v) => {
		const next = MERCY_FROM.find(([id]) => id === v)?.[0];
		if (next === 'q4' || next === 'h2' || next === 'last2') set({ ...get(), mercyFrom: next });
	});
	const sync = (): void => {
		nums.forEach((n) => { n.el.value = String(get()[n.key]); });
		overtime.value = get().overtime ? 'yes' : 'no';
		from.value = get().mercyFrom;
	};
	sync();
	const rows = [...nums.map((n) => field(LABELS[n.key], n.el)), field('Overtime', overtime), field('Running clock starts', from)];
	return { rows, sync };
}

function block(get: () => FootballRules, set: (r: FootballRules) => void): HTMLElement {
	const f = ruleFields(get, set);
	const defaults = btn('Use CIF defaults', () => {
		set(cif(get().mode));
		f.sync();
	});
	return h('div', 's-rules', ...f.rows, h('div', 's-row', defaults));
}

export const footballSetup: SportSetup<'football'> = {
	id: 'football',
	label: 'Football',
	ready: true,
	hint: needs('Football and flag football need'),
	modes: [{ mode: 'football', label: 'Football' }, { mode: 'flag', label: 'Flag football' }],
	modeOf: (r) => r.mode,
	fresh: () => cif('football'),
	setMode: (r, mode) => (isMode(mode) ? cif(mode) : r),
	setLevel: (r) => r,
	rulesHint: 'CIF defaults for the mode. Change them for JV or league rules.',
	block,
	sample,
	buttons,
	keys,
};
