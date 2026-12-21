import { FB_RANGES } from '../../../shared/football/constants';
import type { FootballMode, FootballRules, FootballState } from '../../../shared/football/types';
import { button, h, label, nameBy, row, segmented, type Panel, type Post } from '../dom';
import { field, type Field } from '../field';
import { named } from '../settings';
import { checkInt } from '../validate';

type NumKey = keyof typeof FB_RANGES;

const NUMBERS: [NumKey, string][] = [
	['qtrMin', 'Minutes per quarter'],
	['htMin', 'Halftime minutes'],
	['toPerHalf', 'Timeouts per half'],
	['otTimeouts', 'Timeouts per overtime'],
	['otSpot', 'Overtime start (yards out)'],
	['twoPtFrom', '2-pt try from overtime (0 = never)'],
	['mercyPts', 'Running clock lead (0 = off)'],
];
const MODES: [FootballMode, string][] = [['football', 'Football'], ['flag', 'Flag football']];
const MERCY: [FootballRules['mercyFrom'], string][] = [['q4', 'From the 4th quarter'], ['h2', 'In the 2nd half'], ['last2', 'In the final 2:00']];

function choice(options: [string, string][], onPick: (v: string) => void): HTMLSelectElement {
	const sel = h('select', '');
	sel.append(...options.map(([v, text]) => new Option(text, v)));
	sel.addEventListener('change', () => onPick(sel.value));
	return sel;
}

export function footballRulesPanel(post: Post): Panel<FootballState> {
	const setting = (key: keyof FootballRules, value: number | string | boolean): void => post({ type: 'footballSetting', key, value });
	const mode = segmented(MODES, (m) => post({ type: 'footballMode', mode: m }));
	const modeLbl = label('Game');
	nameBy(mode.root, modeLbl);
	const grid = h('div', 'settings');
	const fields = new Map<NumKey, Field>();
	NUMBERS.forEach(([key, text]) => {
		const f = field('', (t) => checkInt(t, FB_RANGES[key].min, FB_RANGES[key].max), (value) => setting(key, value));
		fields.set(key, f);
		grid.append(named(f.input, text), f.root);
	});
	const overtime = choice([['yes', 'Yes'], ['no', 'No']], (v) => setting('overtime', v === 'yes'));
	const from = choice(MERCY, (v) => setting('mercyFrom', v));
	grid.append(named(overtime, 'Overtime if tied'), overtime, named(from, 'Running clock starts'), from);
	const root = h('details', 'card', h('summary', '', 'Game rules'), row(modeLbl, mode.root), grid, row(button('Use CIF rules', () => post({ type: 'nfhs' }))));
	return {
		root,
		update(s) {
			mode.set(s.rules.mode);
			fields.forEach((f, key) => f.setValue(String(s.rules[key])));
			if (document.activeElement !== overtime) overtime.value = s.rules.overtime ? 'yes' : 'no';
			if (document.activeElement !== from) from.value = s.rules.mercyFrom;
		},
	};
}
