import { DESIGN_NAMES } from '../../shared/constants';
import type { CoreState, Design } from '../../shared/types';
import { button, h, row, segmented, type Panel, type Post } from './dom';

const DESIGNS: [Design, string][] = [['c', DESIGN_NAMES.c], ['b', DESIGN_NAMES.b]];

export function topPanel(post: Post): Panel<CoreState> {
	const show = button('Hide bug', () => post({ type: 'visible' }));
	const design = segmented(DESIGNS, (value) => post({ type: 'design', value }));
	design.root.setAttribute('aria-label', 'Bug design');
	const root = h('section', 'card', row(show, button('Replay entrance', () => post({ type: 'replay' }))), row(design.root));
	return {
		root,
		update(s: CoreState) {
			show.textContent = s.visible ? 'Hide bug' : 'Show bug';
			design.set(s.design);
		},
	};
}
