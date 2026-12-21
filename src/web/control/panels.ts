import type { BasketballState, GameState, SoccerState, Sport } from '../../shared/types';
import { clockPanel } from './clock';
import type { ClockPanel, Panel, Post } from './dom';
import { foulsPanel, resetPanel } from './game';
import { notePanel } from './note';
import { settingsPanel } from './settings';
import { soccerClockPanel } from './soccer/clock';
import { soccerRulesPanel } from './soccer/rules';
import { shootoutPanel, soccerHint } from './soccer/shootout';
import { soccerTeamCard } from './soccer/teamcard';
import { teamCard } from './teamcard';
import { topPanel } from './top';

export interface PanelSet {
	sport: Sport;
	panels: Panel<GameState>[];
	clock: ClockPanel<GameState>;
}

const isBasketball = (s: GameState): s is BasketballState => s.sport === 'basketball';
const isSoccer = (s: GameState): s is SoccerState => s.sport === 'soccer';

// a sport's panel takes only that sport's state
function only<S extends GameState>(is: (s: GameState) => s is S, p: Panel<S>): Panel<GameState> {
	return { root: p.root, update: (s) => { if (is(s)) p.update(s); } };
}

function onlyClock<S extends GameState>(is: (s: GameState) => s is S, c: ClockPanel<S>): ClockPanel<GameState> {
	return { ...only(is, c), tick: c.tick };
}

function basketball(post: Post): PanelSet {
	const clock = onlyClock(isBasketball, clockPanel(post));
	const panels = [
		topPanel(post), clock, only(isBasketball, teamCard('away', post)), only(isBasketball, teamCard('home', post)),
		only(isBasketball, foulsPanel(post)), notePanel(post), only(isBasketball, settingsPanel(post)), resetPanel(post),
	];
	return { sport: 'basketball', panels, clock };
}

function soccer(post: Post): PanelSet {
	const clock = onlyClock(isSoccer, soccerClockPanel(post));
	const sp = (p: Panel<SoccerState>): Panel<GameState> => only(isSoccer, p);
	const panels = [
		topPanel(post), clock, sp(soccerTeamCard('away', post)), sp(soccerTeamCard('home', post)), sp(soccerHint()),
		sp(shootoutPanel()), notePanel(post), sp(soccerRulesPanel(post)), resetPanel(post, 'soccer'),
	];
	return { sport: 'soccer', panels, clock };
}

// the dock's cards for a sport, top to bottom
export function panelsFor(sport: Sport, post: Post): PanelSet {
	return sport === 'soccer' ? soccer(post) : basketball(post);
}
