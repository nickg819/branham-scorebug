import { DESIGN_NAMES, NFHS, SOCCER_NFHS } from '../../shared/constants';
import { RULE_RANGES, SOCCER_RANGES, type RuleNumKey } from '../../shared/limits';
import { isAdded } from '../../shared/added-sports';
import type { Design } from '../../shared/types';
import { h, segmented } from '../../web/control/dom';
import { addedRules, pickLevel, setAddedRules, type GameDraft } from './model';
import { addedSetup, isSport, rulesHint, sportChoices, sportHint } from './sports';
import { btn, field, numInput, section, select } from './ui';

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

const DESIGNS: [Design, string][] = [['c', DESIGN_NAMES.c], ['b', DESIGN_NAMES.b]];
const LEVELS: [string, string][] = [['', 'None'], ['Varsity', 'Varsity'], ['JV', 'JV'], ['Frosh-Soph', 'Frosh-Soph'], ['Freshman', 'Freshman']];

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

// the rules block of the picked sport; an added sport draws its own and saves what it sets
function rulesBlock(g: GameDraft, onChange: () => void): HTMLElement {
	if (g.sport === 'basketball') return basketballRules(g, onChange);
	if (g.sport === 'soccer') return soccerRules(g, onChange);
	const sport = g.sport;
	return addedSetup(sport).block(() => addedRules(g, sport), (r) => {
		setAddedRules(g, sport, r);
		onChange();
	});
}

// the Mode dropdown beside Sport; it is in the page only while the picked sport has modes
function modeField(g: GameDraft, redraw: () => void): { root: HTMLElement; show(row: HTMLElement): void } {
	const pick = select([], (mode) => {
		if (!isAdded(g.sport)) return;
		const setup = addedSetup(g.sport);
		setAddedRules(g, g.sport, setup.setMode(addedRules(g, g.sport), mode));
		redraw();
	});
	const root = field('Mode', pick);
	return {
		root,
		show(row) {
			const id = g.sport;
			const setup = isAdded(id) ? addedSetup(id) : null;
			if (!isAdded(id) || !setup?.modes.length) return root.remove();
			pick.replaceChildren(...setup.modes.map((m) => Object.assign(h('option', '', m.label), { value: m.mode })));
			pick.value = setup.modeOf(addedRules(g, id));
			row.append(root);
		},
	};
}

interface SportPart {
	row: HTMLElement; // Sport, then Mode when the sport has modes
	rulesNote: HTMLElement;
	rules: HTMLElement;
	showRules(): void;
}

// the Sport dropdown with the parts that follow the picked sport: hint, Mode, rules line and rules block
function sportPart(g: GameDraft, onChange: () => void): SportPart {
	const rules = h('div', 's-rulesbox');
	const rulesNote = h('p', 's-hint', rulesHint(g.sport));
	const row = h('div', 's-row');
	const hint = h('span', 's-hint', sportHint(g.sport));
	const mode = modeField(g, () => { part.showRules(); onChange(); });
	const part: SportPart = {
		row, rulesNote, rules,
		showRules() {
			rules.replaceChildren(rulesBlock(g, onChange));
			rulesNote.textContent = rulesHint(g.sport);
			rulesNote.hidden = rulesNote.textContent === '';
			hint.textContent = sportHint(g.sport);
			mode.show(row);
		},
	};
	const sport = select(sportChoices().map((c): [string, string] => [c.id, c.label]), (v) => {
		if (!isSport(v)) return;
		g.sport = v;
		part.showRules();
		onChange();
	});
	sport.value = g.sport;
	sport.classList.add('s-sport');
	part.showRules();
	row.prepend(h('label', 's-field', h('span', 's-label', 'Sport'), sport, hint));
	return part;
}

function designPicker(g: GameDraft, onChange: () => void): HTMLElement {
	const design = segmented(DESIGNS, (v) => {
		g.design = v;
		design.set(v);
		onChange();
	});
	design.set(g.design);
	return design.root;
}

// what the game is leads the form; the picked sport's rules come after the teams
export function gameCards(g: GameDraft, onChange: () => void): { game: HTMLElement; rules: HTMLElement } {
	const part = sportPart(g, onChange);
	const date = Object.assign(h('input', 's-text'), { type: 'date', value: g.date });
	date.addEventListener('input', () => { g.date = date.value; onChange(); });
	const level = select(LEVELS, (v) => {
		pickLevel(g, v);
		if (isAdded(g.sport)) part.showRules(); // a level can set the picked sport's rules
		onChange();
	});
	const game = section('Game',
		part.row,
		h('div', 's-row', field('Date', date, 'Optional, for the file name.'), field('Level', level, 'Optional.')),
		h('div', 's-row', field('Design', designPicker(g, onChange))));
	return { game, rules: section('Rules', part.rulesNote, part.rules) };
}
