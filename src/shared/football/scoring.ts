import { takeName, setPending } from '../pending';
import { other } from '../rules';
import type { GameEvent, Team } from '../types';
import { newSeries, otSeries } from './field';
import { done, fieldOf, strip, tryNumber } from './helpers';
import type { FbHandler, FbResult } from './helpers';
import { otNum, tryPoints } from './periods';
import { scoreText, tryText } from './text';
import type { Ball, FootballState } from './types';

interface Score {
	team: Team;
	player: string;
	points: number;
	word: 'TOUCHDOWN' | 'FIELD GOAL' | 'SAFETY' | null;
	text: (who: string) => string;
	patch?: Partial<FootballState>;
}

// adds the points, uses the typed or pending name once and reports the score with its strip
function scored(s: FootballState, o: Score): FbResult {
	const { name, state } = takeName(s, o.team, o.player);
	const from = s.scores[o.team].score;
	const to = from + o.points;
	const text = o.text(name || s.teams[o.team].name);
	const scores = { ...state.scores, [o.team]: { ...state.scores[o.team], score: to } };
	const event: GameEvent = { type: 'fbScore', team: o.team, from, to, word: o.word, strip: { text, team: o.team, glyphs: [] } };
	return done({ ...state, ...o.patch, scores, lastScorer: o.team }, [event]);
}

function tryBall(s: FootballState, team: Team, n: 1 | 2): Ball {
	const f = fieldOf(s);
	return { ...s.ball, off: team, phase: n === 1 ? 'try1' : 'try2', p: f.len - f.tries[n].yd, down: 1 };
}

// overtime has no kickoffs: the other team starts its series; otherwise a kickoff, or a snap at the start in flag
function afterScore(s: FootballState, scorer: Team): Ball {
	const f = fieldOf(s);
	if (otNum(s.period)) return otSeries(f, other(scorer), s.rules.otSpot);
	if (f.start !== null) return newSeries(f, other(scorer), f.start);
	return { ...s.ball, off: scorer, phase: 'kickoff' };
}

type Word = NonNullable<Score['word']>;

const headline = (s: FootballState, a: { team: Team; player: string }, points: number, word: Word, patch: Partial<FootballState>): FbResult =>
	scored(s, { team: a.team, player: a.player, points, word, text: (who) => scoreText(word, who), patch });

export const touchdown: FbHandler<'touchdown'> = (s, a) =>
	headline(s, a, 6, 'TOUCHDOWN', { ball: tryBall(s, a.team, tryPoints(s)), flag: false });

export const fieldGoal: FbHandler<'fieldGoal'> = (s, a) =>
	fieldOf(s).kicking ? headline(s, a, 3, 'FIELD GOAL', { ball: afterScore(s, a.team) }) : done(s);

// the team scored upon kicks from its own 20
// overtime has no kicks: the scoring team starts its series
export const safety: FbHandler<'safety'> = (s, a) => {
	const kick: Ball = { off: other(a.team), p: 20, ltg: 30, down: 1, phase: 'freekick' };
	return headline(s, a, 2, 'SAFETY', { ball: otNum(s.period) ? otSeries(fieldOf(s), a.team, s.rules.otSpot) : kick });
};

export const tryKind: FbHandler<'tryKind'> = (s, a) => {
	const phase = a.points === 1 ? 'try1' : 'try2';
	if (!tryNumber(s) || s.ball.phase === phase || (a.points === 1 && tryPoints(s) === 2)) return done(s);
	return done({ ...s, ball: tryBall(s, s.ball.off, a.points) });
};

export const tryResult: FbHandler<'tryResult'> = (s, a) => {
	const n = a.points ?? tryNumber(s);
	if (!n || !tryNumber(s) || (n === 1 && tryPoints(s) === 2)) return done(s);
	const team = s.ball.off;
	const name = fieldOf(s).tries[n].name;
	const next = { ...s, ball: afterScore(s, team) };
	if (a.good) return scored(next, { team, player: a.player, points: n, word: null, text: (who) => tryText(name, true, n, who) });
	return done(next, [strip(tryText(name, false, n, s.teams[team].name), team)]);
};

export const score: FbHandler<'score'> = (s, a) => {
	const from = s.scores[a.team].score;
	const to = from + a.delta;
	if ((a.delta !== 1 && a.delta !== -1) || to < 0) return done(s);
	return done({ ...s, scores: { ...s.scores, [a.team]: { ...s.scores[a.team], score: to } } });
};

export const player: FbHandler<'player'> = (s, a) => (s.pending[a.team] === a.player ? done(s) : done(setPending(s, a.team, a.player)));
