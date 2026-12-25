import { DESIGN_NAMES } from '../../shared/constants';
import type { CoreState, Design } from '../../shared/types';
import { button, h, label, nameBy, row, segmented, type Panel, type Post } from './dom';

const DESIGNS: [Design, string][] = [['c', DESIGN_NAMES.c], ['b', DESIGN_NAMES.b]];
const THEMES: ['off' | 'on', string][] = [['off', 'Regular'], ['on', 'Winter']];

export function topPanel(post: Post): Panel<CoreState> {
	const show = button('Hide bug', () => post({ type: 'visible' }));
	const design = segmented(DESIGNS, (value) => post({ type: 'design', value }));
	design.root.setAttribute('aria-label', 'Bug design');
	const theme = segmented(THEMES, (v) => post({ type: 'winter', value: v === 'on' }));
	const themeLbl = label('Theme');
	nameBy(theme.root, themeLbl);
	const root = h('section', 'card', row(show, button('Replay entrance', () => post({ type: 'replay' }))), row(design.root), row(themeLbl, theme.root));
	return {
		root,
		update(s: CoreState) {
			show.textContent = s.visible ? 'Hide bug' : 'Show bug';
			design.set(s.design);
			theme.set(s.show.winter ? 'on' : 'off');
		},
	};
}
