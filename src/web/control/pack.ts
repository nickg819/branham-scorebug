import type { HubMeta } from '../../shared/types';
import { button, h, row, type Post } from './dom';

const CONFIRM = 'This starts a new game. Scores, fouls, timeouts and the clock reset. Load it?';

export interface PackBanner {
	root: HTMLElement;
	update(meta: HubMeta): void;
}

function pending(title: string, post: Post): HTMLElement {
	const load = (): void => {
		if (window.confirm(CONFIRM)) post({ type: 'loadPack' });
	};
	return h(
		'div', 'banner',
		h('p', '', `New game pack found: ${title}. Load it?`),
		row(button('Load', load, 'go'), button('Not now', () => post({ type: 'dismissPack' }))),
	);
}

function problems(errors: string[]): HTMLElement {
	const list = h('ul', '');
	list.append(...errors.map((e) => h('li', '', e)));
	return h('div', 'banner bad', h('p', '', 'Game pack has problems:'), list);
}

export function packBanner(post: Post): PackBanner {
	const root = h('div', 'banners');
	return {
		root,
		update(meta) {
			root.replaceChildren();
			if (meta.pendingPack) root.append(pending(meta.pendingPack.title, post));
			if (meta.packErrors.length > 0) root.append(problems(meta.packErrors));
		},
	};
}
