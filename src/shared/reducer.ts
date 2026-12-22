import { NFHS } from './constants';
import { addedModule, isAddedState } from './added-sports';
import { coreHandlers, expireTimed, restarted, runHandlers } from './core';
import type { CoreResult, HandlerMap } from './core';
import { setPending, takeName } from './pending';
import { stopClock, toggleClock, withRemaining } from './countdown';
import { clockRemaining, freshGame, periodLabel, timeoutTotals } from './rules';
import { reduceSoccer } from './soccer/reducer';
import type { Action, BonusMode, Clock, GameEvent, GameState, BasketballState, Rules, SoccerState, Team, TeamState, TimeoutKind } from './types';

export type ReduceResult = CoreResult<GameState>;
type BasketballResult = CoreResult<BasketballState>;

type Handler<K extends Action['type']> = (s: BasketballState, a: Extract<Action, { type: K }>, now: number) => BasketballResult;

const done = (state: BasketballState, events: GameEvent[] = []): BasketballResult => ({ state, events });

function patchTeam(s: BasketballState, team: Team, patch: Partial<TeamState>): BasketballState {
	return { ...s, scores: { ...s.scores, [team]: { ...s.scores[team], ...patch } } };
}

function patchBoth(s: BasketballState, fn: (t: TeamState) => Partial<TeamState>): BasketballState {
	return patchTeam(patchTeam(s, 'home', fn(s.scores.home)), 'away', fn(s.scores.away));
}

function clampTimeouts(s: BasketballState): BasketballState {
	const tot = timeoutTotals(s);
	return patchBoth(s, t => ({ to60: Math.min(t.to60, tot.to60), to30: Math.min(t.to30, tot.to30) }));
}

const periodMs = (rules: Rules, period: number): number => (period > rules.periods ? rules.otMin : rules.periodMin) * 60000;
const whole = (n: number): number => Math.max(0, Math.trunc(n) || 0);

const score: Handler<'score'> = (s, a) => {
	const from = s.scores[a.team].score;
	const to = Math.max(0, from + a.delta);
	if (to === from) return done(s);
	if (to < from) return done(patchTeam(s, a.team, { score: to }), [{ type: 'scored', team: a.team, from, to }]);
	const named = takeName(s, a.team, ''); // a basket uses the picked player once
	const scored: GameEvent = { type: 'scored', team: a.team, from, to, ...(named.name ? { player: named.name } : {}) };
	return done(patchTeam(named.state, a.team, { score: to }), [scored]);
};

const player: Handler<'player'> = (s, a) => (s.pending[a.team] === a.player ? done(s) : done(setPending(s, a.team, a.player)));

const setScore: Handler<'setScore'> = (s, a) => done(patchTeam(s, a.team, { score: whole(a.value) }));

const foul: Handler<'foul'> = (s, a) => {
	const from = s.scores[a.team].fouls;
	const fouls = Math.max(0, from + a.delta);
	if (fouls <= from) return done(patchTeam(s, a.team, { fouls }));
	const named = takeName(s, a.team, ''); // like a basket, a foul uses the picked player once
	return done(patchTeam(named.state, a.team, { fouls }), [{ type: 'fouled', team: a.team, ...(named.name ? { player: named.name } : {}) }]);
};

const setFouls: Handler<'setFouls'> = (s, a) => done(patchTeam(s, a.team, { fouls: whole(a.value) }));
const doubleFoul: Handler<'doubleFoul'> = s => done(patchBoth(s, t => ({ fouls: t.fouls + 1 })), [{ type: 'doubleFoul' }]);
const resetFouls: Handler<'resetFouls'> = s => done(patchBoth(s, () => ({ fouls: 0 })));
const bonus: Handler<'bonus'> = (s, a) => done(patchTeam(s, a.team, { bonus: a.mode }));

const timeoutKey = (kind: TimeoutKind): 'to60' | 'to30' => (kind === '60' ? 'to60' : 'to30');

const useTimeout: Handler<'useTimeout'> = (s, a, now) => {
	const key = timeoutKey(a.kind);
	if (s.scores[a.team][key] <= 0) return done(s);
	const next = patchTeam(stopClock(s, now), a.team, { [key]: s.scores[a.team][key] - 1 });
	return done(next, [{ type: 'timeout', team: a.team, kind: a.kind }]);
};

const giveTimeout: Handler<'giveTimeout'> = (s, a) => {
	const key = timeoutKey(a.kind);
	const value = Math.min(timeoutTotals(s)[key], s.scores[a.team][key] + 1);
	return done(patchTeam(s, a.team, { [key]: value }));
};

const clockToggle: Handler<'clockToggle'> = (s, _a, now) => done(toggleClock(s, now));

const clockSet: Handler<'clockSet'> = (s, a, now) => done(withRemaining(s, a.ms, now));
const clockNudge: Handler<'clockNudge'> = (s, a, now) => done(withRemaining(s, clockRemaining(s.clock, now) + a.ms, now));

// fouls carry into overtime; otherwise reset each quarter, or at the start of the second half
function foulsResetAt(rules: Rules, next: number): boolean {
	return next <= rules.periods && (rules.foulReset === 'quarter' || next === rules.periods / 2 + 1);
}

const period: Handler<'period'> = (s, a) => {
	const next = Math.max(1, s.period + a.step);
	if (next === s.period) return done(s);
	let n: BasketballState = { ...s, period: next, clock: { remainingMs: periodMs(s.rules, next), runningSince: null } };
	if (a.step > 0 && foulsResetAt(s.rules, next)) n = patchBoth(n, () => ({ fouls: 0 }));
	if (a.step > 0 && next > s.rules.periods) n = patchBoth(n, t => ({ to60: t.to60 + s.rules.otTimeouts }));
	n = patchBoth(n, t => (t.bonus === 'on' ? { bonus: 'auto' as BonusMode } : {}));
	return done(clampTimeouts(n), [{ type: 'periodChanged' }]);
};

const setting: Handler<'setting'> = (s, a) => {
	const value = a.key === 'foulReset' ? (a.value === 'half' ? 'half' : 'quarter') : Number(a.value);
	if (typeof value === 'number' && !Number.isFinite(value)) return done(s);
	return done(clampTimeouts({ ...s, rules: { ...s.rules, [a.key]: value } }));
};

const nfhs: Handler<'nfhs'> = s => done(clampTimeouts({ ...s, rules: { ...NFHS } }));
const resetGame: Handler<'resetGame'> = s => restarted(s, freshGame({ ...s.rules }, { ...s.teams }, s.design));

function periodOverMessage(s: BasketballState): string {
	const tied = s.scores.home.score === s.scores.away.score;
	const { periods } = s.rules;
	if (s.period === periods && tied) return 'END OF REGULATION';
	if (s.period >= periods && !tied) return 'FINAL';
	return 'END OF ' + periodLabel(s.period, periods, true);
}

function expireClock(s: BasketballState, now: number): BasketballResult {
	const running = s.clock.runningSince !== null;
	if (!running || clockRemaining(s.clock, now) > 0) return done(s);
	const stopped: Clock = { remainingMs: 0, runningSince: null };
	return done({ ...s, clock: stopped }, [{ type: 'periodOver', message: periodOverMessage(s) }]);
}

const tick: Handler<'tick'> = (s, _a, now) => {
	const r = expireClock(s, now);
	return { state: expireTimed(r.state, now), events: r.events };
};

const HANDLERS: HandlerMap<BasketballState> = {
	...coreHandlers<BasketballState>(),
	score, setScore, player, foul, setFouls, doubleFoul, resetFouls, bonus,
	useTimeout, giveTimeout, clockToggle, clockSet, clockNudge,
	period, setting, nfhs, resetGame, tick,
};

export function reduce(s: BasketballState, a: Action, now: number): CoreResult<BasketballState>;
export function reduce(s: SoccerState, a: Action, now: number): CoreResult<SoccerState>;
export function reduce(s: GameState, a: Action, now: number): ReduceResult;
export function reduce(s: GameState, a: Action, now: number): ReduceResult {
	if (isAddedState(s)) return addedModule(s.sport).reduce(s, a, now);
	return s.sport === 'soccer' ? reduceSoccer(s, a, now) : runHandlers(HANDLERS, s, a, now);
}
