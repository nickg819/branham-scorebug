import { topicsOf } from '../../shared/stats';
import type { BasketballState, GameState, SoccerState, Sport } from '../../shared/types';
import { baseballPanels } from './baseball/panels';
import { clockPanel } from './clock';
import type { Panel, Post } from './dom';
import { footballPanels } from './football/panels';
import { foulsPanel, resetPanel } from './game';
import { notePanel } from './note';
import { clockForSport, forSport, zone, type PanelSet } from './panelset';
import { settingsPanel } from './settings';
import { showPanel } from './show';
import { soccerClockPanel } from './soccer/clock';
import { soccerRulesPanel } from './soccer/rules';
import { shootoutPanel, soccerHint } from './soccer/shootout';
import { soccerTeamCard } from './soccer/teamcard';
import { statsPanel } from './stats';
import { teamCard } from './teamcard';
import { topPanel } from './top';
import { volleyballPanels } from './volleyball/panels';

const isBasketball = (s: GameState): s is BasketballState => s.sport === 'basketball';
const isSoccer = (s: GameState): s is SoccerState => s.sport === 'soccer';

function basketball(post: Post): PanelSet {
	const clock = zone('center', clockForSport(isBasketball, clockPanel(post)));
	const panels = [
		zone('center', topPanel(post)), clock, zone('away', forSport(isBasketball, teamCard('away', post))), zone('home', forSport(isBasketball, teamCard('home', post))),
		forSport(isBasketball, foulsPanel(post)), notePanel(post), zone('right', forSport(isBasketball, settingsPanel(post))), zone('right', resetPanel(post)),
	];
	return { sport: 'basketball', panels, clock };
}

function soccer(post: Post): PanelSet {
	const clock = zone('center', clockForSport(isSoccer, soccerClockPanel(post)));
	const sp = (p: Panel<SoccerState>): Panel<GameState> => forSport(isSoccer, p);
	const panels = [
		zone('center', topPanel(post)), clock, zone('away', sp(soccerTeamCard('away', post))), zone('home', sp(soccerTeamCard('home', post))), sp(soccerHint()),
		sp(shootoutPanel()), notePanel(post), zone('right', sp(soccerRulesPanel(post))), zone('right', resetPanel(post, 'soccer')),
	];
	return { sport: 'soccer', panels, clock };
}

const SETS: Record<Sport, (post: Post) => PanelSet> = {
	basketball, soccer, volleyball: volleyballPanels, baseball: baseballPanels, football: footballPanels,
};

// the dock's cards for a sport, top to bottom; Broadcast goes under the note bar, or last, with Player stats after it
export function panelsFor(sport: Sport, post: Post): PanelSet {
	const set = SETS[sport](post);
	const panels = [...set.panels];
	const note = panels.findIndex((p) => p.root.dataset.panel === 'note');
	panels.splice(note < 0 ? panels.length : note + 1, 0, zone(set.showZone ?? 'middle', showPanel(post)), ...(topicsOf(sport).length ? [zone('right', statsPanel(post, sport))] : []));
	return { ...set, panels };
}
