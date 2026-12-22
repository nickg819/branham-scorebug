import { timeoutTotals, inBonus } from '../../shared/rules';
import type { BonusMode, BasketballState, Team, TimeoutKind } from '../../shared/types';
import { button, card, h, label, nameBy, row, segmented, type Panel, type Post } from './dom';
import { field } from './field';
import { SCORE_RANGE } from '../../shared/limits';
import { checkInt } from './validate';
import { BRANHAM_ROSTERS } from '../../shared/rosters';
import { rosterPick } from './playerbox';

const MODES: [BonusMode, string][] = [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']];
const SCORE_STEPS = [1, 2, 3, -1];

// a row label; the control it heads is named by the team name plus this label, e.g. "Branham Score"
export function teamLabel(text: string, team: HTMLElement, control: HTMLElement): HTMLElement {
	const lbl = label(text);
	nameBy(control, team, lbl);
	return lbl;
}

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

type NumRow = { root: HTMLElement; set(v: number): void };

function scoreRow(team: Team, name: HTMLElement, post: Post): NumRow {
	const f = field('0', (t) => checkInt(t, ...SCORE_RANGE), (value) => post({ type: 'setScore', team, value }));
	const steps = SCORE_STEPS.map((delta) => button(delta > 0 ? `+${delta}` : '-1', () => post({ type: 'score', team, delta })));
	const root = row(teamLabel('Score', name, f.input), f.root, h('span', 'steps', ...steps));
	root.classList.add('score-row');
	return { root, set: (v) => f.setValue(String(v)) };
}

function foulRow(team: Team, name: HTMLElement, post: Post): NumRow {
	const f = field('0', (t) => checkInt(t, ...SCORE_RANGE), (value) => post({ type: 'setFouls', team, value }));
	const root = row(
		teamLabel('Fouls', name, f.input),
		f.root,
		button('+ Foul', () => post({ type: 'foul', team, delta: 1 })),
		button('-', () => post({ type: 'foul', team, delta: -1 })),
	);
	return { root, set: (v) => f.setValue(String(v)) };
}

export function teamCard(team: Team, post: Post): Panel {
	const swatch = h('span', 'sw');
	const name = h('span', 'tname');
	const score = scoreRow(team, name, post);
	const fouls = foulRow(team, name, post);
	const bonus = segmented(MODES, (mode) => post({ type: 'bonus', team, mode }));
	const bonusState = h('span', 'hint');
	const t60 = timeoutRow(team, '60', post);
	const t30 = timeoutRow(team, '30', post);
	const bonusRow = row(teamLabel('Bonus', name, bonus.root), bonus.root, bonusState);
	const roster = team === 'home' ? BRANHAM_ROSTERS.basketball : undefined; // Branham is always home
	const who = roster ? rosterPick(team, name, post, roster) : null;
	const root = card(h('span', 'team-h', swatch, name), score.root, ...(who ? [who.root] : []), fouls.root, bonusRow, t60.root, t30.root);
	root.classList.add('team');
	return {
		root,
		update(s: BasketballState) {
			const info = s.teams[team];
			const t = s.scores[team];
			swatch.style.background = info.color;
			name.textContent = info.name;
			score.set(t.score);
			who?.show(s.pending[team]);
			fouls.set(t.fouls);
			bonus.set(t.bonus);
			bonusState.textContent = inBonus(s, team) ? 'showing' : 'hidden';
			const tot = timeoutTotals(s);
			t60.count.textContent = `${t.to60} of ${tot.to60}`;
			t30.count.textContent = `${t.to30} of ${tot.to30}`;
		},
	};
}
