import { stopClock } from '../countdown';
import type { GameEvent } from '../types';
import { FIRST_DOWN_MS } from './constants';
import { enforce, flip, gain as playGain, newSeries, otSeries as startOt } from './field';
import type { Foul } from './field';
import { done, fieldOf, hero, isKick, POP, strip, tryNumber } from './helpers';
import type { FbHandler, FbResult } from './helpers';
import { canComeback, inPlay, otNum } from './periods';
import { other } from '../rules';
import { comebackText, penaltyText, turnoverText } from './text';
import type { Ball, FootballState } from './types';

const withBall = (s: FootballState, ball: Ball, events: GameEvent[] = []): FbResult => done({ ...s, ball }, events);

const sameBall = (a: Ball, b: Ball): boolean => a.off === b.off && a.p === b.p && a.ltg === b.ltg && a.down === b.down && a.phase === b.phase;

// a new ball that equals the old one is no change
const setBall = (s: FootballState, ball: Ball): FbResult => (sameBall(s.ball, ball) ? done(s) : withBall(s, ball));

const inOt = (s: FootballState): boolean => otNum(s.period) > 0;

// plays only happen in a quarter or an overtime, and a down only outside a try
const downs = (s: FootballState): boolean => inPlay(s) && s.ball.phase === 'downs';
const open = (s: FootballState): boolean => inPlay(s) && tryNumber(s) === 0;

// in overtime every new series is goal to go
const series = (s: FootballState, b: Ball): Ball => (inOt(s) ? { ...b, ltg: fieldOf(s).len } : b);

// the ball changes hands: overtime starts the team at its spot instead of flipping the field
const change = (s: FootballState, team: Ball['off'], flipped: Ball): Ball => (inOt(s) ? startOt(fieldOf(s), team, s.rules.otSpot) : flipped);

const firstDownEvent = (b: Ball): GameEvent => hero('1ST DOWN', b.off, FIRST_DOWN_MS);

// the other team has the ball where it is; the strip names who has it
function turnedOver(s: FootballState, head: string, ball: Ball): FbResult {
	return withBall(s, ball, [POP, strip(turnoverText(head, s.teams[ball.off].name), ball.off)]);
}

export const receive: FbHandler<'receive'> = (s, a) =>
	(inPlay(s) && isKick(s) ? withBall(s, newSeries(fieldOf(s), a.team, a.yard), [POP]) : done(s));

export const possession: FbHandler<'possession'> = (s, a) => {
	if (a.team === s.ball.off) return done(s);
	return withBall(s, change(s, a.team, newSeries(fieldOf(s), a.team, fieldOf(s).len - s.ball.p)), [POP]);
};

export const down: FbHandler<'down'> = (s, a) => setBall(s, { ...s.ball, down: a.down, phase: 'downs' });

export const toGo: FbHandler<'toGo'> = (s, a) => {
	const f = fieldOf(s);
	return setBall(s, { ...s.ball, ltg: Math.min(f.len, s.ball.p + Math.max(1, a.yards)), phase: 'downs' });
};

// a spot starts a series when asked to, after a kickoff, or when it reaches the line to gain
const startsSeries = (s: FootballState, first: boolean, p: number): boolean =>
	first || s.ball.phase === 'kickoff' || (s.ball.phase === 'downs' && p >= s.ball.ltg);

// side names the half the yard line is in; the same line is p from the offense's own goal when that is its own side
export const spot: FbHandler<'spot'> = (s, a) => {
	const f = fieldOf(s);
	const yard = Math.min(a.yard, f.len / 2);
	const p = Math.min(f.len - 1, Math.max(1, a.side === s.ball.off ? yard : f.len - yard));
	return setBall(s, startsSeries(s, a.first, p) ? series(s, newSeries(f, s.ball.off, p)) : { ...s.ball, p });
};

export const gain: FbHandler<'gain'> = (s, a) => {
	if (!downs(s)) return done(s);
	const r = playGain(fieldOf(s), s.ball, a.yards);
	if (r.result === 'first') return withBall(s, series(s, r.ball), [firstDownEvent(r.ball)]);
	return r.result === 'next' ? withBall(s, r.ball) : turnedOver(s, 'TURNOVER ON DOWNS', change(s, r.ball.off, r.ball));
};

export const firstDown: FbHandler<'firstDown'> = (s) => {
	if (!downs(s)) return done(s);
	const ball = series(s, newSeries(fieldOf(s), s.ball.off, s.ball.p));
	return withBall(s, ball, [firstDownEvent(ball)]);
};

export const nextDown: FbHandler<'nextDown'> = (s) => {
	if (!downs(s)) return done(s);
	if (s.ball.down < 4) return withBall(s, { ...s.ball, down: (s.ball.down + 1) as Ball['down'] });
	return turnedOver(s, 'TURNOVER ON DOWNS', change(s, other(s.ball.off), flip(fieldOf(s), s.ball)));
};

export const turnover: FbHandler<'turnover'> = (s, a) => {
	if (!open(s)) return done(s);
	const head = a.kind === 'interception' ? 'INTERCEPTION' : 'FUMBLE RECOVERED';
	return turnedOver(s, head, change(s, other(s.ball.off), flip(fieldOf(s), s.ball)));
};

export const kickoff: FbHandler<'kickoff'> = (s) => (fieldOf(s).kicking && !inOt(s) ? setBall(s, { ...s.ball, phase: 'kickoff' }) : done(s));

// overtime: each series starts at the opponent's otSpot
export const otSeries: FbHandler<'otSeries'> = (s) => (inOt(s) ? setBall(s, startOt(fieldOf(s), s.ball.off, s.rules.otSpot)) : done(s));

// flag football: the trailing team keeps the ball, 4th down at its own 20
export const comeback: FbHandler<'comeback'> = (s) => {
	const team = s.lastScorer;
	if (!team || !canComeback(s)) return done(s);
	return withBall(s, newSeries(fieldOf(s), team, 20, 4), [POP, strip(comebackText(s.teams[team].name), team)]);
};

export const flag: FbHandler<'flag'> = (s, a, now) => {
	const on = a.on ?? !s.flag;
	if (on === s.flag) return done(s);
	return done(on ? { ...stopClock(s, now), flag: true } : { ...s, flag: false });
};

function enforced(s: FootballState, foul: Foul): Ball {
	const r = enforce(fieldOf(s), s.ball, foul);
	return r.first ? series(s, r.ball) : r.ball;
}

export const penalty: FbHandler<'penalty'> = (s, a) => {
	const foul: Foul = { name: a.name.trim().toUpperCase(), yards: a.yards, team: a.team, effect: a.effect };
	const ball = a.result === 'enforce' ? enforced(s, foul) : s.ball;
	const next = s.flag || ball !== s.ball ? { ...s, flag: false, ball } : s;
	const team = a.result === 'enforce' || a.result === 'declined' ? a.team : null;
	return done(next, [strip(penaltyText(a.result, foul, s.teams[a.team].name), team, ['flag'])]);
};
