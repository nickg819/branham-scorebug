import type { Design, BasketballState } from '../../shared/types';
import { button, h, row, segmented, type Panel, type Post } from './dom';

const DESIGNS: [Design, string][] = [['b', 'Design B'], ['c', 'Design C']];

export function topPanel(post: Post): Panel {
	const show = button('Hide bug', () => post({ type: 'visible' }));
	const design = segmented(DESIGNS, (value) => post({ type: 'design', value }));
	design.root.setAttribute('aria-label', 'Bug design');
	const root = h('section', 'card', row(show, button('Replay entrance', () => post({ type: 'replay' }))), row(design.root));
	return {
		root,
		update(s: BasketballState) {
			show.textContent = s.visible ? 'Hide bug' : 'Show bug';
			design.set(s.design);
		},
	};
}
