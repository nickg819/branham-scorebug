import { NFHS, SOCCER_NFHS } from '../../shared/constants';
import { RULE_RANGES, SOCCER_RANGES, type RuleNumKey } from '../../shared/limits';
import type { Design } from '../../shared/types';
import { h, segmented } from '../../web/control/dom';
import type { GameDraft } from './model';
import { SPORTS, isSport, type OfferedSport } from './sports';
import { btn, field, section, select } from './ui';

// the pack check (parseGamePack) has the final say
const LABELS: Record<RuleNumKey, string> = {
	periods: 'Periods',
	periodMin: 'Minutes per period',
	otMin: 'Overtime minutes',
	to60: '60-second timeouts',
	to30: '30-second timeouts',
	otTimeouts: 'Extra 60-second timeouts each overtime',
	bonusAt: 'Bonus starts on team foul',
};

const DESIGNS: [Design, string][] = [['c', 'C: plates along the bottom'], ['b', 'B: box in the corner']];
const LEVELS: [string, string][] = [['', 'None'], ['Varsity', 'Varsity'], ['JV', 'JV'], ['Frosh-Soph', 'Frosh-Soph'], ['Freshman', 'Freshman']];

interface NumSpec {
	range: [number, number];
	get(): number;
	set(v: number): void;
}

function numInput(spec: NumSpec, onChange: () => void): HTMLInputElement {
	const [lo, hi] = spec.range;
	const el = h('input', 's-num');
	Object.assign(el, { type: 'number', min: String(lo), max: String(hi), step: '1', required: true, value: String(spec.get()) });
	el.addEventListener('input', () => {
		const v = Number(el.value);
		if (el.value === '' || !Number.isInteger(v) || v < lo || v > hi) return; // the field shows as invalid; download checks it
		spec.set(v);
		onChange();
	});
	return el;
}

function basketballRules(g: GameDraft, onChange: () => void): HTMLElement {
	const keys = Object.keys(LABELS) as RuleNumKey[];
	const inputs = keys.map((key) => ({ key, text: LABELS[key], el: numInput({ range: RULE_RANGES[key], get: () => g.rules[key], set: (v) => { g.rules[key] = v; } }, onChange) }));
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

type SoccerNumKey = keyof typeof SOCCER_RANGES;
const SOCCER_LABELS: Record<SoccerNumKey, string> = {
	halfMin: 'Minutes per half', htMin: 'Halftime minutes', otMin: 'Overtime minutes', otPeriods: 'Overtime periods',
};

function soccerRules(g: GameDraft, onChange: () => void): HTMLElement {
	const keys = Object.keys(SOCCER_LABELS) as SoccerNumKey[];
	const inputs = keys.map((key) => ({ key, text: SOCCER_LABELS[key], el: numInput({ range: SOCCER_RANGES[key], get: () => g.soccerRules[key], set: (v) => { g.soccerRules[key] = v; } }, onChange) }));
	const type = select([['regular', 'Regular season'], ['playoff', 'Playoff']], (v) => {
		g.soccerRules.gameType = v === 'playoff' ? 'playoff' : 'regular';
		onChange();
	});
	type.value = g.soccerRules.gameType;
	const nfhs = btn('Use NFHS defaults', () => {
		g.soccerRules = { ...SOCCER_NFHS };
		inputs.forEach((i) => { i.el.value = String(g.soccerRules[i.key]); });
		type.value = g.soccerRules.gameType;
		onChange();
	});
	return h('div', 's-rules', field('Game type', type, 'Playoff adds penalty kicks after overtime.'),
		...inputs.map((i) => field(i.text, i.el)), h('div', 's-row', nfhs));
}

// one rules block per sport; the card swaps them when the sport changes
const RULES_BLOCKS: Record<OfferedSport, (g: GameDraft, onChange: () => void) => HTMLElement> = {
	basketball: basketballRules,
	soccer: soccerRules,
};

export function gameCard(g: GameDraft, onChange: () => void): HTMLElement {
	const rules = h('div', 's-rulesbox');
	const showRules = (): void => rules.replaceChildren(RULES_BLOCKS[g.sport](g, onChange));
	const sport = select(SPORTS.map((s): [string, string] => [s.id, s.label]), (v) => {
		if (!isSport(v)) return;
		g.sport = v;
		showRules();
		onChange();
	});
	sport.value = g.sport;
	const design = segmented(DESIGNS, (v) => {
		g.design = v;
		design.set(v);
		onChange();
	});
	design.set(g.design);
	const date = Object.assign(h('input', 's-text'), { type: 'date', value: g.date });
	date.addEventListener('input', () => { g.date = date.value; onChange(); });
	const level = select(LEVELS, (v) => { g.level = v; onChange(); });
	showRules();
	return section('Game',
		h('div', 's-row', field('Sport', sport, 'Soccer needs Branham Scorebug plugin 1.1 or newer.')),
		h('div', 's-row', field('Design', design.root)),
		h('div', 's-row', field('Date', date, 'Optional, for the file name.'), field('Level', level, 'Optional.')),
		h('h3', '', 'Rules'), h('p', 's-hint', 'NFHS defaults. Change them for JV or tournament rules.'), rules);
}
