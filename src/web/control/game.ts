import { button, card, row, type Panel, type Post } from './dom';

const RESET_CONFIRM = 'Reset the game? Scores, fouls, timeouts, period and the clock go back to the start.';

// double foul, reset fouls and reset game; they never depend on state
export function foulsPanel(post: Post): Panel {
	const root = card(
		'Fouls',
		row(button('Double foul (both +1)', () => post({ type: 'doubleFoul' })), button('Reset fouls', () => post({ type: 'resetFouls' }))),
	);
	return { root, update: () => undefined };
}

export function resetPanel(post: Post): Panel {
	const reset = (): void => {
		if (window.confirm(RESET_CONFIRM)) post({ type: 'resetGame' });
	};
	const root = card('Game', row(button('Reset game...', reset, 'warn')));
	return { root, update: () => undefined };
}
