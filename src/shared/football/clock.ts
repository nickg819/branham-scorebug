import { expireTimed } from '../core';
import { stopClock, toggleClock, withRemaining } from '../countdown';
import { clockRemaining } from '../rules';
import type { FbHandler, FbResult } from './helpers';
import { done, hero, leader, strip } from './helpers';
import { HERO_EVENT_MS } from './constants';
import {
	enterPeriod, inPlay, latchRunningClock, MAX_OT, nextPeriod, otNum, periodMs, periodOrder, returnToPeriod, runningClockOn, timeoutsFor,
} from './periods';
import { runningClockText, timeoutText } from './text';
import type { FbPeriod, FootballState } from './types';
import type { GameEvent, StripText, Team } from '../types';

const lengthMs = (s: FootballState): number => periodMs(s.rules, s.period);

// a quarter or halftime is timed; overtime and the final have no clock
const timed = (s: FootballState): boolean => lengthMs(s) > 0;

// a running clock stays running; the time is clamped to 0 and the period length
const setRemaining = (s: FootballState, ms: number, now: number): FootballState => withRemaining(s, ms, now, lengthMs(s));

export const clockToggle: FbHandler<'clockToggle'> = (s, _a, now) => (timed(s) ? done(toggleClock(s, now)) : done(s));

// a stopped clock that keeps its time is no change
function setTime(s: FootballState, ms: number, now: number): FbResult {
	if (!timed(s)) return done(s);
	const next = setRemaining(s, ms, now);
	return s.clock.runningSince === null && next.clock.remainingMs === s.clock.remainingMs ? done(s) : done(next);
}

export const clockSet: FbHandler<'clockSet'> = (s, a, now) => setTime(s, a.ms, now);

export const clockNudge: FbHandler<'clockNudge'> = (s, a, now) => setTime(s, clockRemaining(s.clock, now) + a.ms, now);

// a running clock that reaches 0 holds at 0 with no event
export const tick: FbHandler<'tick'> = (s, _a, now) => {
	const expired = s.clock.runningSince !== null && clockRemaining(s.clock, now) <= 0;
	return done(expireTimed(expired ? { ...s, clock: { remainingMs: 0, runningSince: null } } : s, now));
};

// back to a regulation period: scores, timeouts and the ball stay as they are
function goesBack(s: FootballState, id: FbPeriod): boolean {
	const order = periodOrder(s);
	return otNum(id) === 0 && order.indexOf(id) < order.indexOf(s.period);
}

function enter(s: FootballState, id: FbPeriod): FbResult {
	if (id === s.period) return done(s);
	if (goesBack(s, id)) return done(returnToPeriod(s, id));
	return done(enterPeriod(s, id), id === 'FT' ? [{ type: 'final' }] : []);
}

export const period: FbHandler<'period'> = (s, a) => {
	if (a.step === 1) return enter(s, nextPeriod(s));
	const order = periodOrder(s);
	const i = order.indexOf(s.period);
	return i > 0 ? enter(s, order[i - 1]) : done(s);
};

// regulation, the final, or an overtime the rules allow or the game has reached
function allowed(s: FootballState, id: FbPeriod): boolean {
	const n = otNum(id);
	if (n === 0) return periodOrder(s).includes(id);
	return n <= MAX_OT && (s.rules.overtime || n <= otNum(s.period));
}

export const setQuarter: FbHandler<'setQuarter'> = (s, a) => (allowed(s, a.id) ? enter(s, a.id) : done(s));

export const final: FbHandler<'final'> = (s) => enter(s, 'FT');

const setTimeouts = (s: FootballState, team: Team, to: number): FootballState => ({ ...s, scores: { ...s.scores, [team]: { ...s.scores[team], to } } });

export const teamTimeout: FbHandler<'teamTimeout'> = (s, a, now) => {
	const left = s.scores[a.team].to - 1;
	if (left < 0 || !inPlay(s)) return done(s);
	const events = [{ type: 'teamTimeout' as const, team: a.team, left }, strip(timeoutText(s.teams[a.team].name, left), a.team)];
	return done(setTimeouts(stopClock(s, now), a.team, left), events);
};

export const teamTimeoutBack: FbHandler<'teamTimeoutBack'> = (s, a) => {
	const to = s.scores[a.team].to;
	return to >= timeoutsFor(s.rules, s.period) ? done(s) : done(setTimeouts(s, a.team, to + 1));
};

// flag football: the stop at 2:00 of each half
export const twoMinute: FbHandler<'twoMinute'> = (s, _a, now) => {
	if (s.rules.mode !== 'flag' || (s.period !== 'Q2' && s.period !== 'Q4')) return done(s);
	return done(stopClock(s, now), [hero('2:00 TIMEOUT', null, HERO_EVENT_MS), strip('TWO-MINUTE TIMEOUT', null)]);
};

// switching to auto from another mode clears the latch, so it is checked again at once
export const runningClock: FbHandler<'runningClock'> = (s, a) => {
	if (a.mode === s.rc.mode) return done(s);
	const next = { ...s, rc: { mode: a.mode, latched: a.mode === 'auto' ? false : s.rc.latched } };
	return done(next, a.mode === 'on' && runningClockOn(next) ? [strip('RUNNING CLOCK', null)] : []);
};

// a score shows its own strip first, then the running clock's; anything else sends the strip at once
function announce(events: GameEvent[], message: StripText): GameEvent[] {
	if (!events.some((e) => e.type === 'fbScore')) return [...events, { type: 'strip', ...message }];
	return events.map((e) => (e.type === 'fbScore' ? { ...e, then: message } : e));
}

// after every action: the lead and the point in the game start the running clock, once
export function withLatch(r: FbResult, now: number): FbResult {
	const { state, latched } = latchRunningClock(r.state, now);
	if (!latched) return r;
	return done(state, announce(r.events, { text: runningClockText(state.rules.mercyPts), team: leader(state), glyphs: [] }));
}
