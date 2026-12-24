import { topicsOf } from '../../shared/stats';
import type { BasketballState, GameState, SoccerState, Sport } from '../../shared/types';
import { baseballPanels } from './baseball/panels';
import { clockPanel } from './clock';
import type { Panel, Post } from './dom';
import { footballPanels } from './football/panels';
import { foulsPanel, resetPanel } from './game';
import { notePanel } from './note';
import { cardId, clockForSport, forSport, place, type PanelSet } from './panelset';
import { settingsPanel } from './settings';
import { showPanel } from './show';
import { soccerClockPanel } from './soccer/clock';
import { soccerRulesPanel } from './soccer/rules';
import { shootoutPanel, soccerHint } from './soccer/shootout';
import { soccerTeamCard } from './soccer/teamcard';
import { statsPanel } from './stats';
import { streamPanel } from './stream';
import { teamCard } from './teamcard';
import { topPanel } from './top';
import { volleyballPanels } from './volleyball/panels';

const isBasketball = (s: GameState): s is BasketballState => s.sport === 'basketball';
const isSoccer = (s: GameState): s is SoccerState => s.sport === 'soccer';

function basketball(post: Post): PanelSet {
	const clock = place('middle', 'clock', clockForSport(isBasketball, clockPanel(post)));
	const bp = (p: Panel<BasketballState>): Panel<GameState> => forSport(isBasketball, p);
	const panels = [
		place('middle', 'bug', topPanel(post)), clock,
		place('left', 'away', bp(teamCard('away', post))), place('right', 'home', bp(teamCard('home', post))),
		place('left', 'fouls', bp(foulsPanel(post))), place('left', 'note', notePanel(post)),
		place('right', 'rules', bp(settingsPanel(post))), place('right', 'reset', resetPanel(post)),
	];
	return { sport: 'basketball', panels, clock };
}

function soccer(post: Post): PanelSet {
	const clock = place('middle', 'clock', clockForSport(isSoccer, soccerClockPanel(post)));
	const sp = (p: Panel<SoccerState>): Panel<GameState> => forSport(isSoccer, p);
	const panels = [
		place('middle', 'bug', topPanel(post)), clock,
		place('left', 'away', sp(soccerTeamCard('away', post))), place('right', 'home', sp(soccerTeamCard('home', post))),
		place('left', 'tip', sp(soccerHint())), place('left', 'shootout', sp(shootoutPanel())), place('left', 'note', notePanel(post)),
		place('right', 'rules', sp(soccerRulesPanel(post))), place('right', 'reset', resetPanel(post, 'soccer')),
	];
	return { sport: 'soccer', panels, clock };
}

const SETS: Record<Sport, (post: Post) => PanelSet> = {
	basketball, soccer, volleyball: volleyballPanels, baseball: baseballPanels, football: footballPanels,
};

// the dock's cards for a sport, top to bottom; Stream check, Broadcast and Player stats go after the note bar, or last
export function panelsFor(sport: Sport, post: Post): PanelSet {
	const set = SETS[sport](post);
	const at = set.panels.findIndex((p) => cardId(p.root) === 'note') + 1 || set.panels.length;
	const added = [place(set.streamColumn ?? 'left', 'stream', streamPanel()), place(set.showColumn ?? 'middle', 'broadcast', showPanel(post))];
	if (topicsOf(sport).length) added.push(place('right', 'stats', statsPanel(post, sport)));
	return { ...set, panels: [...set.panels.slice(0, at), ...added, ...set.panels.slice(at)] };
}
