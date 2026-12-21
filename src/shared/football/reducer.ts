import { coreHandlers, restarted, runHandlers } from '../core';
import type { HandlerMap } from '../core';
import { withRemaining } from '../countdown';
import { clockRemaining } from '../rules';
import type { Action } from '../types';
import * as ball from './ball';
import * as clock from './clock';
import { FB_CIF } from './constants';
import { newSeries } from './field';
import { done, fieldOf } from './helpers';
import type { FbHandler, FbResult } from './helpers';
import { freshFootball, periodMs, timeoutsFor } from './periods';
import * as scoring from './scoring';
import { validRule } from './rulecheck';
import type { FootballRules, FootballState } from './types';

const sameRules = (a: FootballRules, b: FootballRules): boolean => (Object.keys(a) as Array<keyof FootballRules>).every((k) => a[k] === b[k]);

// timeouts never pass the new total and the clock never passes the new period length
function applyRules(s: FootballState, rules: FootballRules, now: number): FbResult {
	const total = timeoutsFor(rules, s.period);
	const cap = (t: FootballState['scores']['home']) => ({ ...t, to: Math.min(t.to, total) });
	const scores = { home: cap(s.scores.home), away: cap(s.scores.away) };
	const len = periodMs(rules, s.period);
	const over = len > 0 && clockRemaining(s.clock, now) > len;
	const capped = scores.home.to === s.scores.home.to && scores.away.to === s.scores.away.to;
	if (sameRules(s.rules, rules) && capped && !over) return done(s);
	const next = { ...s, rules, scores: capped ? s.scores : scores };
	return done(over ? withRemaining(next, len, now, len) : next);
}

// mode is changed by footballMode, never here
const footballSetting: FbHandler<'footballSetting'> = (s, a, now) => {
	if (a.key === 'mode' || !validRule(a.key, a.value)) return done(s);
	return applyRules(s, { ...s.rules, [a.key]: a.value }, now);
};

// loads that mode's CIF defaults and puts the ball on a legal spot
const footballMode: FbHandler<'footballMode'> = (s, a, now) => {
	if (a.mode === s.rules.mode) return done(s);
	const rules = { ...FB_CIF[a.mode] };
	const f = fieldOf({ ...s, rules });
	return applyRules({ ...s, ball: newSeries(f, s.ball.off, f.start ?? s.ball.p) }, rules, now);
};

// the current mode's CIF defaults; the ball stays
const nfhs: FbHandler<'nfhs'> = (s, _a, now) => applyRules(s, { ...FB_CIF[s.rules.mode] }, now);

const downBar: FbHandler<'downBar'> = (s, a) => {
	const on = a.on ?? !s.downBar;
	return on === s.downBar ? done(s) : done({ ...s, downBar: on });
};

// rules, design, teams and the down bar stay; the entrance plays again
const resetGame: FbHandler<'resetGame'> = (s) =>
	restarted(s, { ...freshFootball({ ...s.rules }, { ...s.teams }, s.design), downBar: s.downBar });

const HANDLERS: HandlerMap<FootballState> = {
	...coreHandlers<FootballState>(),
	touchdown: scoring.touchdown, fieldGoal: scoring.fieldGoal, safety: scoring.safety, tryKind: scoring.tryKind,
	tryResult: scoring.tryResult, score: scoring.score, player: scoring.player,
	receive: ball.receive, possession: ball.possession, down: ball.down, toGo: ball.toGo, spot: ball.spot, gain: ball.gain, firstDown: ball.firstDown,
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
