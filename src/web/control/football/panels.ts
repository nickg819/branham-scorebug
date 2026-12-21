import type { Post } from '../dom';
import { notePanel } from '../note';
import type { PanelSet } from '../panelset';
import { resetPanel } from '../game';
import { topPanel } from '../top';

// not built yet: the shared cards only, and no clock face
export function footballPanels(post: Post): PanelSet {
	return { sport: 'football', panels: [topPanel(post), notePanel(post), resetPanel(post, 'football')], clock: null };
}
