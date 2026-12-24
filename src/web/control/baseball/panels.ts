import type { GameState } from '../../../shared/types';
import type { BaseballState } from '../../../shared/baseball/types';
import { resetPanel } from '../game';
import { notePanel } from '../note';
import type { Panel, Post } from '../dom';
import { forSport, zone, type PanelSet } from '../panelset';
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
		zone('center', topPanel(post)), zone('center', bb(inningPanel(post))), zone('center', bb(pitchPanel(post))), bb(playPanel(post)),
		zone('away', bb(baseballTeamCard('away', post))), zone('home', bb(baseballTeamCard('home', post))), bb(linePanel(post)),
		notePanel(post), zone('right', bb(baseballRulesPanel(post))), zone('right', resetPanel(post, 'baseball')),
	];
	return { sport: 'baseball', panels, clock: null };
}
