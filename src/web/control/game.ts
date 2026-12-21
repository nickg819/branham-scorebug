import type { CoreState, Sport } from '../../shared/types';
import { button, card, row, type Panel, type Post } from './dom';

const RESET_CONFIRM: Record<Sport, string> = {
	basketball: 'Reset the game? Scores, fouls, timeouts, period and the clock go back to the start.',
	soccer: 'Reset scores, cards, shootout, period and clock? Game rules are kept.',
	volleyball: 'Reset all sets, scores, timeouts and substitutions? Game rules are kept.',
	baseball: 'Reset runs, hits, errors, count, inning and pitchers? Game rules are kept.',
	football: 'Reset scores, timeouts, ball, quarter and clock? Game rules are kept.',
};

// double foul, reset fouls and reset game; they never depend on state
export function foulsPanel(post: Post): Panel {
	const root = card(
		'Fouls',
		row(button('Double foul (both +1)', () => post({ type: 'doubleFoul' })), button('Reset fouls', () => post({ type: 'resetFouls' }))),
	);
	return { root, update: () => undefined };
}

export function resetPanel(post: Post, sport: Sport = 'basketball'): Panel<CoreState> {
	const reset = (): void => {
		if (window.confirm(RESET_CONFIRM[sport])) post({ type: 'resetGame' });
	};
	const root = card('Game', row(button('Reset game...', reset, 'warn')));
	return { root, update: () => undefined };
}
