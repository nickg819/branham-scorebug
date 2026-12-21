import { BB_DEFAULTS } from '../shared/baseball/constants';
import { freshBaseball } from '../shared/baseball/rules';
import { NFHS, SOCCER_NFHS } from '../shared/constants';
import { FB_CIF } from '../shared/football/constants';
import { freshFootball } from '../shared/football/periods';
import { freshGame } from '../shared/rules';
import { freshSoccerGame } from '../shared/soccer/rules';
import type { GameState, Sport } from '../shared/types';
import { VB_NFHS } from '../shared/volleyball/constants';
import { freshVolleyball } from '../shared/volleyball/rules';

type Teams = GameState['teams'];

// a game at its start, so a folder's keys can be read before a game of its sport is loaded
export const IDLE_GAME: { [K in Sport]: (teams: Teams) => GameState } = {
	basketball: (t) => freshGame(NFHS, t, 'b'),
	soccer: (t) => freshSoccerGame(SOCCER_NFHS, t, 'b'),
	volleyball: (t) => freshVolleyball(VB_NFHS, t, 'b'),
	baseball: (t) => freshBaseball(BB_DEFAULTS, t, 'b'),
	football: (t) => freshFootball(FB_CIF.football, t, 'b'),
};
