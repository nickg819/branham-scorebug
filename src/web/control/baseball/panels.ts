import type { GameState } from '../../../shared/types';
import type { BaseballState } from '../../../shared/baseball/types';
import { resetPanel } from '../game';
import { notePanel } from '../note';
import type { Panel, Post } from '../dom';
import { forSport, place, type PanelSet } from '../panelset';
import { topPanel } from '../top';
import { inningPanel, linePanel } from './inning';
import { pitchPanel } from './pitch';
import { playPanel } from './play';
import { baseballRulesPanel } from './rules';
import { baseballTeamCard } from './teamcard';

const isBaseball = (s: GameState): s is BaseballState => s.sport === 'baseball';

// the cards top to bottom; the game has no clock
export function baseballPanels(post: Post): PanelSet {
	const bb = (p: Panel<BaseballState>): Panel<GameState> => {
		p.root.classList.add('baseball-card');
		return forSport(isBaseball, p);
	};
	const panels = [
		place('middle', 'bug', topPanel(post)), place('middle', 'inning', bb(inningPanel(post))), place('middle', 'pitch', bb(pitchPanel(post))),
		place('left', 'away', bb(baseballTeamCard('away', post))), place('right', 'home', bb(baseballTeamCard('home', post))),
		place('left', 'play', bb(playPanel(post))), place('left', 'line', bb(linePanel(post))), place('right', 'note', notePanel(post)),
		place('right', 'rules', bb(baseballRulesPanel(post))), place('right', 'reset', resetPanel(post, 'baseball')),
	];
	return { sport: 'baseball', panels, clock: null, streamColumn: 'right' };
}
