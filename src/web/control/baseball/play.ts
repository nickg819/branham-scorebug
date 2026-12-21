import { atBat } from '../../../shared/baseball/rules';
import type { BaseballAction, BaseballState, PlayKind } from '../../../shared/baseball/types';
import { button, card, h, label, row, type Panel, type Post } from '../dom';
import { playerBox } from '../playerbox';
import { atBatLine, buttonName, namesOf } from './view';

const HITS: [PlayKind, string][] = [
	['out', 'Out in play'], ['single', 'Single'], ['double', 'Double'], ['triple', 'Triple'], ['hr', 'Home run'],
];
const REACH: [PlayKind, string][] = [['walk', 'Walk'], ['ibb', 'Intentional walk'], ['hbp', 'Hit by pitch'], ['error', 'On error']];
const BASES: [0 | 1 | 2, string][] = [[0, '1st'], [1, '2nd'], [2, '3rd']];

type BaseIndex = Extract<BaseballAction, { type: 'base' }>['index'];

function baseButton(index: BaseIndex, text: string, post: Post): HTMLButtonElement {
	const b = button(text, () => post({ type: 'base', index }));
	b.setAttribute('aria-label', buttonName(text, 'runner on base', ''));
	return b;
}

// the Player box follows the team at bat (the team coming up in a break); plays use its name
export function playPanel(post: Post): Panel<BaseballState> {
	let state: BaseballState | null = null;
	const who = h('span', 'tname');
	who.hidden = true;
	const atBatEl = h('span', 'state');
	const box = playerBox(() => (state ? atBat(state) : 'away'), who, post);
	const plays = [...HITS, ...REACH].map(([kind, text]) =>
		button(text, () => post({ type: 'play', kind, player: box.player() }), kind === 'hr' ? 'go' : ''));
	const bases = BASES.map(([i, text]) => baseButton(i, text, post));
	const clear = button('Clear', () => post({ type: 'clearBases' }), 'sub');
	const root = card(h('span', '', 'Play ', atBatEl), who, box.root, row(...plays.slice(0, 5)), row(...plays.slice(5)),
		row(label('Bases'), ...bases, clear));
	root.classList.add('baseball-play');
	return {
		root,
		update(s) {
			state = s;
			const names = namesOf(s);
			who.textContent = names[atBat(s)];
			atBatEl.textContent = atBatLine(s, names);
			box.show(s.pending[atBat(s)]);
			plays.forEach((b) => { b.disabled = s.phase === 'final'; });
			bases.forEach((b, i) => { b.setAttribute('aria-pressed', String(s.bases[i])); b.disabled = s.phase !== 'play'; });
			clear.disabled = s.phase !== 'play';
		},
	};
}
