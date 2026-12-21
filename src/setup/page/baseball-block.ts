import { h } from '../../web/control/dom';
import { BB_RANGES } from '../../shared/baseball/constants';
import { ruleFields, setGameType, setMode, type Rules } from './baseball-rules';
import { btn, field, numInput, select, toggle } from './ui';

const TYPES: [string, string][] = [['regular', 'Regular season'], ['playoff', 'Playoff']];
const TYPE_HINT = 'Softball playoffs add the tiebreaker.';

// the rules block: game type, the numbers, the line score and the preset button; set also redraws the preview
export function baseballBlock(get: () => Rules, set: (r: Rules) => void): HTMLElement {
	const change = (patch: Partial<Rules>): void => set({ ...get(), ...patch });
	const inputs = ruleFields(get().mode).map(({ key, label }) => ({
		key, label, el: numInput({ range: BB_RANGES[key], get: () => get()[key], set: (v) => change({ [key]: v }) }, () => {}),
	}));
	const sync = (): void => inputs.forEach((i) => { i.el.value = String(get()[i.key]); });
	const type = select(TYPES, (v) => {
		set(setGameType(get(), v === 'playoff' ? 'playoff' : 'regular'));
		sync();
	});
	type.value = get().gameType;
	const line = toggle('Line score after each half', (on) => change({ autoLine: on }));
	line.set(get().autoLine, false);
	const presets = btn('Use CCS presets', () => {
		set(setMode(get(), get().mode));
		type.value = get().gameType;
		sync();
	});
	return h('div', 's-rules', field('Game type', type, TYPE_HINT), ...inputs.map((i) => field(i.label, i.el)), line.root, h('div', 's-row', presets));
}
