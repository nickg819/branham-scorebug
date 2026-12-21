import { BB_RANGES } from '../../../shared/baseball/constants';
import type { BaseballRules, BaseballState } from '../../../shared/baseball/types';
import { button, h, row, type Panel, type Post } from '../dom';
import { field, type Field } from '../field';
import { named } from '../settings';
import { checkInt } from '../validate';

type NumKey = keyof typeof BB_RANGES;

const LABELS: Record<NumKey, string> = {
	innings: 'Innings',
	rr1Runs: 'Run rule: runs ahead',
	rr1Inn: 'Run rule: after inning',
	rr2Runs: 'Second run rule: runs ahead',
	rr2Inn: 'Second run rule: after inning',
	tbInn: 'Tiebreaker runner on 2nd from inning',
	pitchLimit: 'Pitch limit (panel only)',
};

const MODES: [string, string][] = [['baseball', 'Baseball'], ['softball', 'Softball (fast pitch)']];
const TYPES: [string, string][] = [['regular', 'Regular season'], ['playoff', 'Playoff']];
const LINES: [string, string][] = [['yes', 'Show'], ['no', 'Do not show']];

// a select that posts its value; the panel keeps it in step with the game unless it has focus
function choice(options: [string, string][], onPick: (v: string) => void): HTMLSelectElement {
	const sel = h('select', '');
	sel.append(...options.map(([value, text]) => new Option(text, value)));
	sel.addEventListener('change', () => onPick(sel.value));
	return sel;
}

const HINT = 'Mode and game type load the CCS numbers; every field stays editable for league rules. 0 turns a rule off.';

export function baseballRulesPanel(post: Post): Panel<BaseballState> {
	const set = (key: keyof BaseballRules, value: number | string | boolean): void => post({ type: 'bbSetting', key, value });
	const mode = choice(MODES, (v) => set('mode', v));
	const type = choice(TYPES, (v) => set('gameType', v));
	const auto = choice(LINES, (v) => set('autoLine', v === 'yes'));
	const grid = h('div', 'settings', named(mode, 'Mode'), mode, named(type, 'Game type'), type);
	const fields = new Map<NumKey, Field>();
	(Object.keys(LABELS) as NumKey[]).forEach((key) => {
		const f = field('', (t) => checkInt(t, ...BB_RANGES[key]), (value) => set(key, value));
		fields.set(key, f);
		grid.append(named(f.input, LABELS[key]), f.root);
	});
	grid.append(named(auto, 'Line score after each half'), auto);
	const ccs = button('Use CCS presets', () => post({ type: 'nfhs' }));
	const root = h('details', 'card', h('summary', '', 'Game rules'), grid, h('p', 'hint', HINT), row(ccs));
	const sync = (sel: HTMLSelectElement, value: string): void => { if (document.activeElement !== sel) sel.value = value; };
	return {
		root,
		update(s) {
			fields.forEach((f, key) => f.setValue(String(s.rules[key])));
			sync(mode, s.rules.mode);
			sync(type, s.rules.gameType);
			sync(auto, s.rules.autoLine ? 'yes' : 'no');
		},
	};
}
