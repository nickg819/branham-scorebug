import { coreHandlers, restarted, runHandlers } from '../core';
import type { HandlerMap } from '../core';
import { withRemaining } from '../countdown';
import { clockRemaining } from '../rules';
import type { Action } from '../types';
import * as ball from './ball';
import * as clock from './clock';
import { FB_CIF, FB_RANGES } from './constants';
import { newSeries } from './field';
import { done, fieldOf } from './helpers';
import type { FbHandler, FbResult } from './helpers';
import { freshFootball, periodMs, timeoutsFor } from './periods';
import * as scoring from './scoring';
import type { FootballMode, FootballRules, FootballState } from './types';

const MERCY_FROM: readonly string[] = ['q4', 'h2', 'last2'];
type RangeKey = keyof typeof FB_RANGES;

// null when the key is not a rule the operator changes or the value is out of range
function withRule(r: FootballRules, key: keyof FootballRules, value: unknown): FootballRules | null {
	if (key === 'overtime') return typeof value === 'boolean' ? { ...r, overtime: value } : null;
	if (key === 'mercyFrom') return typeof value === 'string' && MERCY_FROM.includes(value) ? { ...r, mercyFrom: value as FootballRules['mercyFrom'] } : null;
	if (!Object.hasOwn(FB_RANGES, key)) return null;
	const { min, max } = FB_RANGES[key as RangeKey];
	return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? { ...r, [key]: value } : null;
}

// timeouts never pass the new total and the clock never passes the new period length
function applyRules(s: FootballState, rules: FootballRules, now: number): FbResult {
	const total = timeoutsFor(rules, s.period);
	const cap = (t: FootballState['scores']['home']) => ({ ...t, to: Math.min(t.to, total) });
	const next = { ...s, rules, scores: { home: cap(s.scores.home), away: cap(s.scores.away) } };
	const len = periodMs(rules, s.period);
	return done(len > 0 ? withRemaining(next, clockRemaining(s.clock, now), now, len) : next);
}

const footballSetting: FbHandler<'footballSetting'> = (s, a, now) => {
	const rules = withRule(s.rules, a.key, a.value);
	return rules && rules[a.key] !== s.rules[a.key] ? applyRules(s, rules, now) : done(s);
};

// loads that mode's CIF defaults and puts the ball on a legal spot
function loadMode(s: FootballState, mode: FootballMode, now: number): FbResult {
	const rules = { ...FB_CIF[mode] };
	const f = fieldOf({ ...s, rules });
	return applyRules({ ...s, ball: newSeries(f, s.ball.off, f.start ?? s.ball.p) }, rules, now);
}

const footballMode: FbHandler<'footballMode'> = (s, a, now) => loadMode(s, a.mode, now);

const nfhs: FbHandler<'nfhs'> = (s, _a, now) => loadMode(s, s.rules.mode, now);

const downBar: FbHandler<'downBar'> = (s, a) => {
	const on = a.on ?? !s.downBar;
	return on === s.downBar ? done(s) : done({ ...s, downBar: on });
};

// rules, design, teams and the down bar stay; the entrance plays again
const resetGame: FbHandler<'resetGame'> = (s) =>
	restarted({ ...freshFootball({ ...s.rules }, { ...s.teams }, s.design), downBar: s.downBar });

const HANDLERS: HandlerMap<FootballState> = {
	...coreHandlers<FootballState>(),
	touchdown: scoring.touchdown, fieldGoal: scoring.fieldGoal, safety: scoring.safety, tryKind: scoring.tryKind,
	tryResult: scoring.tryResult, score: scoring.score, player: scoring.player,
	possession: ball.possession, down: ball.down, toGo: ball.toGo, spot: ball.spot, gain: ball.gain, firstDown: ball.firstDown,
	nextDown: ball.nextDown, turnover: ball.turnover, kickoff: ball.kickoff, otSeries: ball.otSeries, comeback: ball.comeback,
	flag: ball.flag, penalty: ball.penalty,
	clockToggle: clock.clockToggle, clockSet: clock.clockSet, clockNudge: clock.clockNudge, tick: clock.tick, period: clock.period,
	setQuarter: clock.setQuarter, final: clock.final, teamTimeout: clock.teamTimeout, teamTimeoutBack: clock.teamTimeoutBack,
	twoMinute: clock.twoMinute, runningClock: clock.runningClock,
	footballSetting, footballMode, nfhs, downBar, resetGame,
};

export function reduceFootball(s: FootballState, a: Action, now: number): FbResult {
	return clock.withLatch(runHandlers(HANDLERS, s, a, now), now);
}
