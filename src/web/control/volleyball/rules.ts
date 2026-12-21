import { VB_CHOICES, VB_RANGES } from '../../../shared/volleyball/constants';
import type { VolleyballRules, VolleyballState } from '../../../shared/volleyball/types';
import { button, h, row, type Panel, type Post } from '../dom';
import { field, type Field } from '../field';
import { named } from '../settings';
import { checkInt } from '../validate';

type NumKey = keyof typeof VB_RANGES;
type ChoiceKey = keyof typeof VB_CHOICES;

const NUM_LABELS: Record<NumKey, string> = {
	setPts: 'Points per set',
	decPts: 'Deciding set points',
	cap: 'Cap past target (0 for none)',
	toPerSet: 'Timeouts per set',
	toSec: 'Timeout length (seconds)',
	breakMin: 'Minutes between sets',
	subsPerSet: 'Substitutions per set',
};

const CHOICE_LABELS: Record<ChoiceKey, [string, (n: number) => string]> = {
	bestOf: ['Match format', (n) => `Best of ${n}`],
	winBy: ['Win by', (n) => `Win by ${n}`],
};

// grid order: the format and the points first, then the limits
const ORDER: (NumKey | ChoiceKey)[] = ['bestOf', 'setPts', 'decPts', 'winBy', 'cap', 'toPerSet', 'toSec', 'breakMin', 'subsPerSet'];

interface Control {
	label: HTMLElement;
	root: HTMLElement;
	set(s: VolleyballRules): void;
}

function choiceControl(key: ChoiceKey, post: Post): Control {
	const [text, show] = CHOICE_LABELS[key];
	const sel = h('select', '');
	sel.append(...VB_CHOICES[key].map((n) => new Option(show(n), String(n))));
	sel.addEventListener('change', () => post({ type: 'vbSetting', key, value: Number(sel.value) }));
	return { label: named(sel, text), root: sel, set: (r) => { if (document.activeElement !== sel) sel.value = String(r[key]); } };
}

function numberControl(key: NumKey, post: Post): Control {
	const f: Field = field('', (t) => checkInt(t, ...VB_RANGES[key]), (value) => post({ type: 'vbSetting', key, value }));
	return { label: named(f.input, NUM_LABELS[key]), root: f.root, set: (r) => f.setValue(String(r[key])) };
}

const control = (key: NumKey | ChoiceKey, post: Post): Control =>
	Object.hasOwn(VB_CHOICES, key) ? choiceControl(key as ChoiceKey, post) : numberControl(key as NumKey, post);

export function volleyballRulesPanel(post: Post): Panel<VolleyballState> {
	const controls = ORDER.map((key) => control(key, post));
	const grid = h('div', 'settings');
	controls.forEach((c) => grid.append(c.label, c.root));
	const root = h('details', 'card', h('summary', '', 'Game rules'), grid, row(button('Use NFHS rules', () => post({ type: 'nfhs' }))));
	return {
		root,
		update: (s) => controls.forEach((c) => c.set(s.rules)),
	};
}
