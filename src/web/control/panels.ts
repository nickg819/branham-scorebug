import type { BasketballState, GameState, SoccerState, Sport } from '../../shared/types';
import { baseballPanels } from './baseball/panels';
import { clockPanel } from './clock';
import type { Panel, Post } from './dom';
import { footballPanels } from './football/panels';
import { foulsPanel, resetPanel } from './game';
import { notePanel } from './note';
import { clockForSport, forSport, type PanelSet } from './panelset';
import { settingsPanel } from './settings';
import { showPanel } from './show';
import { soccerClockPanel } from './soccer/clock';
import { soccerRulesPanel } from './soccer/rules';
import { shootoutPanel, soccerHint } from './soccer/shootout';
import { soccerTeamCard } from './soccer/teamcard';
import { teamCard } from './teamcard';
import { topPanel } from './top';
import { volleyballPanels } from './volleyball/panels';

const isBasketball = (s: GameState): s is BasketballState => s.sport === 'basketball';
const isSoccer = (s: GameState): s is SoccerState => s.sport === 'soccer';

function basketball(post: Post): PanelSet {
	const clock = clockForSport(isBasketball, clockPanel(post));
	const panels = [
		topPanel(post), clock, forSport(isBasketball, teamCard('away', post)), forSport(isBasketball, teamCard('home', post)),
		forSport(isBasketball, foulsPanel(post)), notePanel(post), forSport(isBasketball, settingsPanel(post)), resetPanel(post),
	];
	return { sport: 'basketball', panels, clock };
}

function soccer(post: Post): PanelSet {
	const clock = clockForSport(isSoccer, soccerClockPanel(post));
	const sp = (p: Panel<SoccerState>): Panel<GameState> => forSport(isSoccer, p);
	const panels = [
		topPanel(post), clock, sp(soccerTeamCard('away', post)), sp(soccerTeamCard('home', post)), sp(soccerHint()),
		sp(shootoutPanel()), notePanel(post), sp(soccerRulesPanel(post)), resetPanel(post, 'soccer'),
	];
	return { sport: 'soccer', panels, clock };
}

const SETS: Record<Sport, (post: Post) => PanelSet> = {
	basketball, soccer, volleyball: volleyballPanels, baseball: baseballPanels, football: footballPanels,
};

// the dock's cards for a sport, top to bottom; Broadcast goes under the note bar, or last
export function panelsFor(sport: Sport, post: Post): PanelSet {
	const set = SETS[sport](post);
	const panels = [...set.panels];
	const note = panels.findIndex((p) => p.root.dataset.panel === 'note');
	panels.splice(note < 0 ? panels.length : note + 1, 0, showPanel(post));
	return { ...set, panels };
}
