import { timeoutTotals, inBonus } from '../../shared/rules';
import type { BonusMode, GameState, Team, TimeoutKind } from '../../shared/types';
import { button, card, h, label, row, segmented, type Panel, type Post } from './dom';
import { field } from './field';
import { SCORE_RANGE } from '../../shared/limits';
import { checkInt } from './validate';

const MODES: [BonusMode, string][] = [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']];
const SCORE_STEPS = [1, 2, 3, -1];

function timeoutRow(team: Team, kind: TimeoutKind, post: Post): { root: HTMLElement; count: HTMLElement } {
	const count = h('span', 'count');
	const root = row(
		label(`${kind}-sec TO`),
		count,
		button('Use', () => post({ type: 'useTimeout', team, kind })),
		button('Give back', () => post({ type: 'giveTimeout', team, kind })),
	);
	return { root, count };
}

function scoreRow(team: Team, post: Post): { root: HTMLElement; set(v: number): void } {
	const f = field('0', (t) => checkInt(t, ...SCORE_RANGE), (value) => post({ type: 'setScore', team, value }));
	const steps = SCORE_STEPS.map((delta) => button(delta > 0 ? `+${delta}` : '-1', () => post({ type: 'score', team, delta })));
	return { root: row(label('Score'), f.root, ...steps), set: (v) => f.setValue(String(v)) };
}

function foulRow(team: Team, post: Post): { root: HTMLElement; set(v: number): void } {
	const f = field('0', (t) => checkInt(t, ...SCORE_RANGE), (value) => post({ type: 'setFouls', team, value }));
	const root = row(
		label('Fouls'),
		f.root,
		button('+ Foul', () => post({ type: 'foul', team, delta: 1 })),
		button('-', () => post({ type: 'foul', team, delta: -1 })),
	);
	return { root, set: (v) => f.setValue(String(v)) };
}

export function teamCard(team: Team, post: Post): Panel {
	const swatch = h('span', 'sw');
	const name = h('span', 'tname');
	const score = scoreRow(team, post);
	const fouls = foulRow(team, post);
	const bonus = segmented(MODES, (mode) => post({ type: 'bonus', team, mode }));
	const bonusState = h('span', 'hint');
	const t60 = timeoutRow(team, '60', post);
	const t30 = timeoutRow(team, '30', post);
	const root = card(h('span', 'team-h', swatch, name), score.root, fouls.root, row(label('Bonus'), bonus.root, bonusState), t60.root, t30.root);
	return {
		root,
		update(s: GameState) {
			const info = s.teams[team];
			const t = s.scores[team];
			swatch.style.background = info.color;
			swatch.style.boxShadow = `inset 0 -3px 0 ${info.accent}`;
			name.textContent = info.name;
			score.set(t.score);
			fouls.set(t.fouls);
			bonus.set(t.bonus);
			bonusState.textContent = inBonus(s, team) ? 'showing' : 'hidden';
			const tot = timeoutTotals(s);
			t60.count.textContent = `${t.to60} of ${tot.to60}`;
			t30.count.textContent = `${t.to30} of ${tot.to30}`;
		},
	};
}
