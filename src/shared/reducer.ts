import { NFHS } from './constants';
import { expireNote, hideNote as coreHideNote, replay as coreReplay, setDesign, showNote, toggleVisible } from './core';
import { clockRemaining, freshGame, periodLabel, timeoutTotals } from './rules';
import { reduceSoccer } from './soccer/reducer';
import type { CoreResult } from './core';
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

// folds elapsed time into remainingMs and stops the clock
function stopClock(s: BasketballState, now: number): BasketballState {
	return { ...s, clock: { remainingMs: clockRemaining(s.clock, now), runningSince: null } };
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
	return done(patchTeam(s, a.team, { score: to }), [{ type: 'scored', team: a.team, from, to }]);
};

const setScore: Handler<'setScore'> = (s, a) => done(patchTeam(s, a.team, { score: whole(a.value) }));

const foul: Handler<'foul'> = (s, a) => {
	const from = s.scores[a.team].fouls;
	const fouls = Math.max(0, from + a.delta);
	const events: GameEvent[] = fouls > from ? [{ type: 'fouled', team: a.team }] : [];
	return done(patchTeam(s, a.team, { fouls }), events);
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

const clockToggle: Handler<'clockToggle'> = (s, _a, now) => {
	if (s.clock.runningSince !== null) return done(stopClock(s, now));
	if (s.clock.remainingMs <= 0) return done(s);
	return done({ ...s, clock: { remainingMs: s.clock.remainingMs, runningSince: now } });
};

// keeps a running clock running from `now` with the new remaining time
function withRemaining(s: BasketballState, remainingMs: number, now: number): BasketballState {
	const runningSince = s.clock.runningSince === null ? null : now;
	return { ...s, clock: { remainingMs: Math.max(0, remainingMs), runningSince } };
}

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

const visible: Handler<'visible'> = (s, a) => toggleVisible(s, a.value);
const replay: Handler<'replay'> = s => coreReplay(s);
const design: Handler<'design'> = (s, a) => done(setDesign(s, a.value));
const note: Handler<'note'> = (s, a, now) => done(showNote(s, a.text, a.team, now));
const hideNote: Handler<'hideNote'> = s => done(coreHideNote(s));

const setting: Handler<'setting'> = (s, a) => {
	const value = a.key === 'foulReset' ? (a.value === 'half' ? 'half' : 'quarter') : Number(a.value);
	if (typeof value === 'number' && !Number.isFinite(value)) return done(s);
	return done(clampTimeouts({ ...s, rules: { ...s.rules, [a.key]: value } }));
};

const nfhs: Handler<'nfhs'> = s => done(clampTimeouts({ ...s, rules: { ...NFHS } }));
// a reset replays the entrance when the bug is visible, as the prototype did
const resetGame: Handler<'resetGame'> = s => {
	const fresh = freshGame({ ...s.rules }, { ...s.teams }, s.design);
	return done(fresh, fresh.visible ? [{ type: 'enter' }] : []);
};
const unchanged = (s: BasketballState): BasketballResult => done(s);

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
	return { state: expireNote(r.state, now), events: r.events };
};

const HANDLERS: { [K in Action['type']]: Handler<K> } = {
	score, setScore, foul, setFouls, doubleFoul, resetFouls, bonus,
	useTimeout, giveTimeout, clockToggle, clockSet, clockNudge,
	period, visible, replay, design, note, hideNote, setting, nfhs, resetGame,
	tick, loadPack: unchanged, dismissPack: unchanged,
	goal: unchanged, card: unchanged, uncard: unchanged, pk: unchanged, pkUndo: unchanged,
	setPeriod: unchanged, final: unchanged, player: unchanged, soccerSetting: unchanged,
};

function reduceBasketball(s: BasketballState, a: Action, now: number): BasketballResult {
	const handler = HANDLERS[a.type] as (s: BasketballState, a: Action, now: number) => BasketballResult;
	return handler(s, a, now);
}

export function reduce(s: BasketballState, a: Action, now: number): CoreResult<BasketballState>;
export function reduce(s: SoccerState, a: Action, now: number): CoreResult<SoccerState>;
export function reduce(s: GameState, a: Action, now: number): ReduceResult;
export function reduce(s: GameState, a: Action, now: number): ReduceResult {
	return s.sport === 'soccer' ? reduceSoccer(s, a, now) : reduceBasketball(s, a, now);
}
