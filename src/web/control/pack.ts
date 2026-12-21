import type { HubMeta, Sport } from '../../shared/types';
import { button, h, row, type Post } from './dom';
import { packLine } from './soccer/view';

// names what a load resets for the pack's sport
const CONFIRM: Record<Sport, string> = {
	basketball: 'This starts a new game. Scores, fouls, timeouts and the clock reset. Load it?',
	soccer: 'This starts a new game. Scores, cards, the shootout, the period and the clock reset. Load it?',
	volleyball: 'This starts a new match. Sets, scores, timeouts and substitutions reset. Load it?',
	baseball: 'This starts a new game. Runs, hits, errors, the count, the inning and pitchers reset. Load it?',
	football: 'This starts a new game. Scores, timeouts, the ball, the quarter and the clock reset. Load it?',
};

export interface PackBanner {
	root: HTMLElement;
	update(meta: HubMeta, loaded: Sport): void;
}

function pending(meta: HubMeta, loaded: Sport, post: Post): HTMLElement {
	const confirmText = CONFIRM[meta.pendingSport ?? 'basketball'];
	const load = (): void => {
		if (window.confirm(confirmText)) post({ type: 'loadPack' });
	};
	const sw = packLine(meta, loaded);
	return h(
		'div', 'banner',
		h('p', '', `New game pack found: ${meta.pendingPack?.title ?? ''}. Load it?`),
		...(sw ? [h('p', 'switch', sw)] : []),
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
		update(meta, loaded) {
			root.replaceChildren();
			if (meta.pendingPack) root.append(pending(meta, loaded, post));
			if (meta.packErrors.length > 0) root.append(problems(meta.packErrors));
		},
	};
}
