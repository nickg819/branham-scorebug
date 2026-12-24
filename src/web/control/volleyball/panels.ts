import type { GameState } from '../../../shared/types';
import type { VolleyballState } from '../../../shared/volleyball/types';
import { h, type Panel, type Post } from '../dom';
import { resetPanel } from '../game';
import { notePanel } from '../note';
import { clockForSport, forSport, place, type PanelSet } from '../panelset';
import { topPanel } from '../top';
import { volleyballRulesPanel } from './rules';
import { setPanel } from './sets';
import { volleyballTeamCard } from './teamcard';

const HINT = 'Calls score the point and name it in the strip. Player is used by the next call or card, then cleared. '
	+ "Red, Disqualify and delay Penalty give the other team the point and the serve. Coach marks the next card as the bench's.";

const isVolleyball = (s: GameState): s is VolleyballState => s.sport === 'volleyball';

// the line under the team cards; it never depends on state
const hintPanel = (): Panel<VolleyballState> => ({ root: h('p', 'hint team-hint', HINT), update: () => undefined });

export function volleyballPanels(post: Post): PanelSet {
	const clock = place('middle', 'clock', clockForSport(isVolleyball, setPanel(post)));
	const vp = (p: Panel<VolleyballState>): Panel<GameState> => forSport(isVolleyball, p);
	const panels = [
		place('middle', 'bug', topPanel(post)), clock,
		place('left', 'away', vp(volleyballTeamCard('away', post))), place('right', 'home', vp(volleyballTeamCard('home', post))),
		place('left', 'tip', vp(hintPanel())), place('left', 'note', notePanel(post)),
		place('right', 'rules', vp(volleyballRulesPanel(post))), place('right', 'reset', resetPanel(post, 'volleyball')),
	];
	return { sport: 'volleyball', panels, clock };
}
