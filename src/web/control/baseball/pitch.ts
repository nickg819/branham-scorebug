import type { BaseballAction, BaseballState } from '../../../shared/baseball/types';
import { button, card, h, label, row, type Panel, type Post } from '../dom';
import { buttonName, countLine, outsLine } from './view';

type Kind = Extract<BaseballAction, { type: 'pitch' }>['kind'];
type Field = Extract<BaseballAction, { type: 'countFix' }>['field'];

const PITCHES: [Kind, string][] = [['ball', 'Ball'], ['strike', 'Strike'], ['foul', 'Foul'], ['looking', 'Called strike 3']];
const FIXES: [Field, 1 | -1, string, string][] = [
	['balls', -1, 'Ball -', 'take one ball off'], ['balls', 1, 'Ball +', 'add one ball'],
	['strikes', -1, 'Strike -', 'take one strike off'], ['strikes', 1, 'Strike +', 'add one strike'],
	['outs', -1, 'Out -', 'take one out off'], ['outs', 1, 'Out +', 'add one out'],
];

function fixButton([field, delta, text, name]: (typeof FIXES)[number], post: Post): HTMLButtonElement {
	const b = button(text, () => post({ type: 'countFix', field, delta }), 'sub');
	b.setAttribute('aria-label', buttonName(text, name, ''));
	return b;
}

// the count and outs, the four pitches, and the fix row (play only)
export function pitchPanel(post: Post): Panel<BaseballState> {
	const count = h('span', 'count', '0-0');
	const outs = h('span', 'state');
	const pitches = PITCHES.map(([kind, text]) => button(text, () => post({ type: 'pitch', kind })));
	const fixes = FIXES.map((f) => fixButton(f, post));
	const root = card('Pitch', row(count, outs), row(...pitches), row(label('Fix'), ...fixes));
	return {
		root,
		update(s) {
			count.textContent = countLine(s);
			outs.textContent = outsLine(s);
			pitches.forEach((b) => { b.disabled = s.phase === 'final'; });
			fixes.forEach((b) => { b.disabled = s.phase !== 'play'; });
		},
	};
}
