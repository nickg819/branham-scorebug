import { SOCCER_NFHS } from '../../../shared/constants';
import { SOCCER_RANGES } from '../../../shared/limits';
import type { SoccerRules, SoccerState } from '../../../shared/types';
import { button, h, row, type Panel, type Post } from '../dom';
import { field, type Field } from '../field';
import { named } from '../settings';
import { checkInt } from '../validate';
import { refusedRules } from './view';

type NumKey = keyof typeof SOCCER_RANGES;

const LABELS: Record<NumKey, string> = {
	halfMin: 'Minutes per half',
	htMin: 'Halftime minutes',
	otMin: 'Minutes per overtime period',
	otPeriods: 'Overtime periods',
};

type Guard = (rules: (r: SoccerRules) => SoccerRules, send: () => void) => boolean;

// sends a rules change unless it would drop the current period; then says why instead and returns false
function guarded(msg: HTMLElement, current: () => SoccerState | null): Guard {
	return (rules, send) => {
		const s = current();
		const why = s ? refusedRules(s, rules(s.rules)) : null;
		msg.textContent = why ?? '';
		if (!why) send();
		return !why;
	};
}

function gameTypeSelect(onPick: (v: string) => void): HTMLSelectElement {
	const sel = h('select', '');
	sel.append(new Option('Regular season', 'regular'), new Option('Playoff', 'playoff'));
	sel.addEventListener('change', () => onPick(sel.value));
	return sel;
}

export function soccerRulesPanel(post: Post): Panel<SoccerState> {
	let state: SoccerState | null = null;
	const msg = h('p', 'err rules-msg');
	msg.setAttribute('role', 'alert');
	const guard = guarded(msg, () => state);
	const setting = (key: keyof SoccerRules, value: number | string): boolean =>
		guard((r) => ({ ...r, [key]: value }), () => post({ type: 'soccerSetting', key, value }));
	const type = gameTypeSelect((v) => {
		if (!setting('gameType', v) && state) type.value = state.rules.gameType;
	});
	const grid = h('div', 'settings', named(type, 'Game type'), type);
	const fields = new Map<NumKey, Field>();
	(Object.keys(SOCCER_RANGES) as NumKey[]).forEach((key) => {
		const f = field('', (t) => checkInt(t, ...SOCCER_RANGES[key]), (value) => setting(key, value));
		fields.set(key, f);
		grid.append(named(f.input, LABELS[key]), f.root);
	});
	const nfhs = button('Use NFHS rules', () => guard((r) => ({ ...SOCCER_NFHS, gameType: r.gameType }), () => post({ type: 'nfhs' })));
	const root = h('details', 'card', h('summary', '', 'Game rules'), grid, msg, row(nfhs));
	return {
		root,
		update(s) {
			if (state?.period !== s.period) msg.textContent = '';
			state = s;
			fields.forEach((f, key) => f.setValue(String(s.rules[key])));
			if (document.activeElement !== type) type.value = s.rules.gameType;
		},
	};
}
