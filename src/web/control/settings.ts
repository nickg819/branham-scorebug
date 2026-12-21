import type { BasketballState, Rules } from '../../shared/types';
import { button, h, nameBy, type Panel, type Post } from './dom';
import { field, type Field } from './field';
import { RULE_RANGES, type RuleNumKey } from '../../shared/limits';
import { checkInt } from './validate';

const LABELS: Record<RuleNumKey, string> = {
	periods: 'Periods in regulation',
	periodMin: 'Minutes per period',
	otMin: 'Minutes per overtime',
	to60: '60-sec timeouts per team',
	to30: '30-sec timeouts per team',
	otTimeouts: 'Extra 60-sec per overtime',
	bonusAt: 'Bonus at team foul #',
};

function foulResetSelect(post: Post): HTMLSelectElement {
	const sel = h('select', '');
	sel.append(new Option('Quarter', 'quarter'), new Option('Half', 'half'));
	sel.addEventListener('change', () => post({ type: 'setting', key: 'foulReset', value: sel.value }));
	return sel;
}

// the row's visible label, tied to its control
export function named(control: HTMLElement, text: string): HTMLElement {
	const lbl = h('span', 'slabel', text);
	nameBy(control, lbl);
	return lbl;
}

export function settingsPanel(post: Post): Panel {
	const fields = new Map<RuleNumKey, Field>();
	const grid = h('div', 'settings');
	(Object.keys(RULE_RANGES) as RuleNumKey[]).forEach((key) => {
		const f = field('', (t) => checkInt(t, ...RULE_RANGES[key]), (value) => post({ type: 'setting', key, value }));
		fields.set(key, f);
		grid.append(named(f.input, LABELS[key]), f.root);
	});
	const reset = foulResetSelect(post);
	grid.append(named(reset, 'Team fouls reset each'), reset);
	const root = h('details', 'card', h('summary', '', 'Game rules and limits'), grid, h('div', 'row', button('Use NFHS rules', () => post({ type: 'nfhs' }))));
	return {
		root,
		update(s: BasketballState) {
			fields.forEach((f, key) => f.setValue(String(s.rules[key as keyof Rules])));
			if (document.activeElement !== reset) reset.value = s.rules.foulReset;
		},
	};
}
