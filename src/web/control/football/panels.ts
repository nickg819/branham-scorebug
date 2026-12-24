import type { FootballState } from '../../../shared/football/types';
import type { GameState } from '../../../shared/types';
import { h, type Panel, type Post } from '../dom';
import { resetPanel } from '../game';
import { notePanel } from '../note';
import { clockForSport, forSport, place, type PanelSet } from '../panelset';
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
	const clock = place('middle', 'clock', clockForSport(isFootball, footballClockPanel(post)));
	const hint: Panel<GameState> = { root: h('p', 'hint team-hint', HINT), update: () => undefined };
	const teams = { away: footballTeamCard('away', post), home: footballTeamCard('home', post) };
	const ball = ballPanel({ players: { away: teams.away.player, home: teams.home.player } }, post);
	const panels = [
		place('middle', 'bug', topPanel(post)), clock, place('left', 'away', fb(teams.away)), place('right', 'home', fb(teams.home)),
		place('left', 'ball', fb(ball)), place('middle', 'flag', fb(flagPanel(post))), place('left', 'tip', hint), place('middle', 'note', notePanel(post)),
		place('right', 'rules', fb(footballRulesPanel(post))), place('right', 'reset', resetPanel(post, 'football')),
	];
	return { sport: 'football', panels, clock, showColumn: 'right', streamColumn: 'right' };
}
