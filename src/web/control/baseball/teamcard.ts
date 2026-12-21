import { PLAYER_MAX } from '../../../shared/limits';
import type { BaseballState } from '../../../shared/baseball/types';
import { runs } from '../../../shared/baseball/rules';
import type { Team } from '../../../shared/types';
import { button, card, h, row, type Panel, type Post } from '../dom';
import { teamLabel } from '../teamcard';
import { pitchLine } from '../../../shared/baseball/text';
import { blurDraft, buttonName, keepDraft, runLine } from './view';

const spacer = (): HTMLElement => h('span', 'lbl');

// buttons whose accessible name is their text, what they do and the team
type Labeled = [HTMLButtonElement, string][];

function labeled(list: Labeled, text: string, what: string, onClick: () => void, cls = ''): HTMLButtonElement {
	const b = button(text, onClick, cls);
	list.push([b, what]);
	return b;
}

function runRows(team: Team, list: Labeled, post: Post): { rows: HTMLElement[]; big: HTMLElement; he: HTMLElement } {
	const big = h('span', 'big', '0');
	const he = h('span', 'state');
	const stat = (key: 'hits' | 'errors', delta: 1 | -1): HTMLButtonElement =>
		labeled(list, `${key === 'hits' ? 'H' : 'E'} ${delta > 0 ? '+' : '-'}`, `${key} ${delta > 0 ? 'plus' : 'minus'} 1`,
			() => post({ type: 'stat', team, key, delta }), 'sub');
	const rows = [
		row(h('span', 'lbl', 'Runs'), big, labeled(list, 'Run +1', '', () => post({ type: 'score', team, delta: 1 }), 'go'),
			labeled(list, '-1', 'run minus 1', () => post({ type: 'score', team, delta: -1 }))),
		row(h('span', 'lbl', 'H / E'), stat('hits', -1), stat('hits', 1), stat('errors', -1), stat('errors', 1), he),
	];
	return { rows, big, he };
}

interface PitcherRows {
	rows: HTMLElement[];
	show(s: BaseballState): void;
	clear(): void;
}

interface DraftInput {
	input: HTMLInputElement;
	cleared(): void;
	sync(hubName: string): void;
	sent(): void;
}

// what is typed stays until Pitching change sends it; otherwise the box shows the hub's pitcher, also after an emptied box loses focus
function draftInput(): DraftInput {
	const input = Object.assign(h('input', 'player-in'), { type: 'text', maxLength: PLAYER_MAX, placeholder: '14 A. LEE' });
	let draft = false;
	let shown = '';
	input.addEventListener('input', () => { draft = true; });
	input.addEventListener('blur', () => {
		draft = blurDraft(input.value, shown);
		if (!draft) input.value = shown;
	});
	return {
		input,
		cleared: () => { draft = false; shown = ''; },
		sent: () => { draft = false; },
		sync(hubName) {
			draft = keepDraft(draft, shown, hubName);
			shown = hubName;
			if (!draft) input.value = hubName;
		},
	};
}

function pitcherRows(team: Team, name: HTMLElement, list: Labeled, post: Post): PitcherRows {
	const box = draftInput();
	const change = (): void => {
		box.sent();
		post({ type: 'pitchingChange', team, name: box.input.value });
	};
	box.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') change(); });
	const count = h('span', 'state');
	const rows = [
		row(teamLabel('Pitcher', name, box.input), box.input),
		row(spacer(), labeled(list, 'Pitching change', 'pitching change', change),
			labeled(list, 'Show pitcher', 'show pitcher', () => post({ type: 'showPitcher', team }))),
		row(h('span', 'lbl', 'Pitches'), labeled(list, '-1', 'pitches minus 1', () => post({ type: 'pitches', team, delta: -1 }), 'sub'),
			labeled(list, '+1', 'pitches plus 1', () => post({ type: 'pitches', team, delta: 1 }), 'sub'), count),
	];
	return {
		rows,
		clear: box.cleared,
		show(s) {
			box.sync(s.scores[team].pitcher.name);
			const p = pitchLine(s, team);
			count.textContent = p.text;
			count.className = `state pc ${p.level}`;
		},
	};
}

export function baseballTeamCard(team: Team, post: Post): Panel<BaseballState> {
	const swatch = h('span', 'sw');
	const name = h('span', 'tname');
	const list: Labeled = [];
	const score = runRows(team, list, post);
	const pitcher = pitcherRows(team, name, list, post);
	const root = card(h('span', 'team-h', swatch, name), ...score.rows, ...pitcher.rows);
	root.classList.add('team', 'baseball-team');
	return {
		root,
		newGame: pitcher.clear,
		update(s) {
			const info = s.teams[team];
			swatch.style.background = info.color;
			name.textContent = info.name;
			score.big.textContent = String(runs(s, team));
			score.he.textContent = runLine(s, team);
			list.forEach(([b, what]) => b.setAttribute('aria-label', buttonName(b.textContent ?? '', what, info.name)));
			pitcher.show(s);
		},
	};
}
