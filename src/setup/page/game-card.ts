import { NFHS } from '../../shared/constants';
import type { Design, Rules } from '../../shared/types';
import { h, segmented } from '../../web/control/dom';
import type { GameDraft } from './model';
import { btn, field, section, select } from './ui';

type NumKey = Exclude<keyof Rules, 'foulReset'>;

// label and allowed range; the pack check (parseGamePack) has the final say
const NUMS: [NumKey, string, number, number][] = [
	['periods', 'Periods', 1, 8],
	['periodMin', 'Minutes per period', 1, 20],
	['otMin', 'Overtime minutes', 1, 10],
	['to60', '60-second timeouts', 0, 9],
	['to30', '30-second timeouts', 0, 9],
	['otTimeouts', 'Extra 60-second timeouts each overtime', 0, 3],
	['bonusAt', 'Bonus starts on team foul', 1, 20],
];

const DESIGNS: [Design, string][] = [['c', 'C: plates along the bottom'], ['b', 'B: box in the corner']];
const LEVELS: [string, string][] = [['', 'None'], ['Varsity', 'Varsity'], ['JV', 'JV'], ['Frosh-Soph', 'Frosh-Soph'], ['Freshman', 'Freshman']];

function numInput(g: GameDraft, key: NumKey, lo: number, hi: number, onChange: () => void): HTMLInputElement {
	const el = h('input', 's-num');
	Object.assign(el, { type: 'number', min: String(lo), max: String(hi), step: '1', required: true, value: String(g.rules[key]) });
	el.addEventListener('input', () => {
		const v = Number(el.value);
		if (el.value === '' || !Number.isInteger(v) || v < lo || v > hi) return; // the field shows as invalid; download checks it
		g.rules[key] = v;
		onChange();
	});
	return el;
}

function rulesBlock(g: GameDraft, onChange: () => void): HTMLElement {
	const inputs = NUMS.map(([key, text, lo, hi]) => ({ key, el: numInput(g, key, lo, hi, onChange), text }));
	const reset = select([['quarter', 'Quarter'], ['half', 'Half']], (v) => {
		g.rules.foulReset = v === 'half' ? 'half' : 'quarter';
		onChange();
	});
	reset.value = g.rules.foulReset;
	const nfhs = btn('Use NFHS defaults', () => {
		g.rules = { ...NFHS };
		inputs.forEach((i) => { i.el.value = String(g.rules[i.key]); });
		reset.value = g.rules.foulReset;
		onChange();
	});
	return h('div', 's-rules', ...inputs.map((i) => field(i.text, i.el)), field('Team fouls reset each', reset), h('div', 's-row', nfhs));
}

export function gameCard(g: GameDraft, onChange: () => void): HTMLElement {
	const sport = select([['basketball', 'Basketball']], () => undefined);
	sport.disabled = true;
	const design = segmented(DESIGNS, (v) => {
		g.design = v;
		design.set(v);
		onChange();
	});
	design.set(g.design);
	const date = Object.assign(h('input', 's-text'), { type: 'date', value: g.date });
	date.addEventListener('input', () => { g.date = date.value; onChange(); });
	const level = select(LEVELS, (v) => { g.level = v; onChange(); });
	return section('Game',
		h('div', 's-row', field('Sport', sport), field('Design', design.root)),
		h('div', 's-row', field('Date', date, 'Optional, for the file name.'), field('Level', level, 'Optional.')),
		h('h3', '', 'Rules'), h('p', 's-hint', 'NFHS defaults. Change them for JV or tournament rules.'), rulesBlock(g, onChange));
}
