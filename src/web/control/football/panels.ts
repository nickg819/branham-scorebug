import type { FootballState } from '../../../shared/football/types';
import type { GameState } from '../../../shared/types';
import { h, type Panel, type Post } from '../dom';
import { resetPanel } from '../game';
import { notePanel } from '../note';
import { clockForSport, forSport, zone, type PanelSet } from '../panelset';
import { topPanel } from '../top';
import { ballPanel } from './ball';
import { footballClockPanel } from './clock';
import { flagPanel } from './flag';
import { footballRulesPanel } from './rules';
import { footballTeamCard } from './teamcard';

const isFootball = (s: GameState): s is FootballState => s.sport === 'football';
const fb = (p: Panel<FootballState>): Panel<GameState> => forSport(isFootball, p);

const HINT = 'Player is used by the next score or try, then cleared. Safety scores 2 for the team that made it.';

export function footballPanels(post: Post): PanelSet {
	const clock = zone('center', clockForSport(isFootball, footballClockPanel(post)));
	const hint: Panel<GameState> = { root: h('p', 'hint team-hint', HINT), update: () => undefined };
	const teams = { away: footballTeamCard('away', post), home: footballTeamCard('home', post) };
	const ball = ballPanel({ players: { away: teams.away.player, home: teams.home.player } }, post);
	const panels = [
		zone('center', topPanel(post)), clock, fb(ball), zone('middle', fb(flagPanel(post))), zone('away', fb(teams.away)), zone('home', fb(teams.home)), zone('middle', hint),
		zone('middle', notePanel(post)), zone('right', fb(footballRulesPanel(post))), zone('right', resetPanel(post, 'football')),
	];
	return { sport: 'football', panels, clock, showZone: 'right' };
}
