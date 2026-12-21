import { BB_DEFAULTS } from './baseball/constants';
import { freshBaseball } from './baseball/rules';
import { NFHS, SOCCER_NFHS } from './constants';
import { FB_CIF } from './football/constants';
import { freshFootball } from './football/periods';
import { freshGame } from './rules';
import { freshSoccerGame } from './soccer/rules';
import type { GameState, Sport } from './types';
import { VB_NFHS } from './volleyball/constants';
import { freshVolleyball } from './volleyball/rules';

type Teams = GameState['teams'];

// a game at its start, for a sport with no game loaded: its keys draw from it, and the load key starts it
export const IDLE_GAME: { [K in Sport]: (teams: Teams) => GameState } = {
	basketball: (t) => freshGame(NFHS, t, 'b'),
	soccer: (t) => freshSoccerGame(SOCCER_NFHS, t, 'b'),
	volleyball: (t) => freshVolleyball(VB_NFHS, t, 'b'),
	baseball: (t) => freshBaseball(BB_DEFAULTS, t, 'b'),
	football: (t) => freshFootball(FB_CIF.football, t, 'b'),
};
