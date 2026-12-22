import { leader } from '../../../shared/football/helpers';
import { finalText } from '../../../shared/football/text';
import type { FootballState } from '../../../shared/football/types';
import type { GameEvent, StripText } from '../../../shared/types';
import { all, anim } from '../anim';
import type { CalloutTiming } from '../word-callout';

export type FbScore = Extract<GameEvent, { type: 'fbScore' }>;

// +6 TOUCHDOWN, +3 FIELD GOAL and +2 SAFETY; the score lands at ms - wipeMs
export const SCORE_TIMING: CalloutTiming = { ms: 3000, wipeMs: 360, letterMs: 55, whoDelay: 560, shineDelay: 820 };

// the points, then what scored them: +3 FIELD GOAL
export const calloutWord = (e: Pick<FbScore, 'from' | 'to'>, word: string): string => `+${e.to - e.from} ${word}`;

// the winner's colors, neutral for a tie
export const finalStrip = (s: FootballState): StripText =>
	({ text: finalText(s, { home: s.teams.home.name, away: s.teams.away.name }), team: leader(s), glyphs: [] });

// the ball pops in beside the new offense
export function popBall(root: HTMLElement): void {
	all('.has-ball .poss svg', root).forEach((el) => anim(el, [
		{ transform: 'scale(.3) rotate(-30deg)' }, { transform: 'scale(1.25) rotate(6deg)', offset: 0.6 }, { transform: 'none' },
	], { duration: 520, easing: 'ease-out' }));
}

// the timeout just used flashes white, then settles dim
export function flashPip(pips: HTMLElement): void {
	pips.querySelector('.used')?.animate([{ background: '#fff', transform: 'scaleY(2.4)' }, { transform: 'none' }], { duration: 700 });
}
