import { PLAYERS_ON_FIELD, SOCCER_NFHS } from '../constants';
import { expireNote, hideNote as coreHideNote, replay as coreReplay, setDesign, showNote, toggleVisible } from '../core';
import type { CoreResult } from '../core';
import { clockRemaining } from '../rules';
import type { Action, CardKind, GameEvent, Kick, SoccerRules, SoccerState, SoccerTeamState, Team } from '../types';
import {
	freshSoccerGame, isTimed, minuteAt, nextPeriodId, periodMs, periodOf, pkAllowed, playingWith, soccerPeriods,
} from './rules';

export type SoccerResult = CoreResult<SoccerState>;
type Handler<K extends Action['type']> = (s: SoccerState, a: Extract<Action, { type: K }>, now: number) => SoccerResult;

const done = (state: SoccerState, events: GameEvent[] = []): SoccerResult => ({ state, events });

function patchTeam(s: SoccerState, team: Team, patch: Partial<SoccerTeamState>): SoccerState {
	return { ...s, scores: { ...s.scores, [team]: { ...s.scores[team], ...patch } } };
}

const withPending = (s: SoccerState, team: Team, text: string): SoccerState => ({ ...s, pending: { ...s.pending, [team]: text } });

// the action's own name wins, else the team's pending name; either way pending is cleared
function takeName(s: SoccerState, team: Team, typed: string): { name: string; state: SoccerState } {
	const own = typed.trim();
	return { name: (own || s.pending[team].trim()).toUpperCase(), state: withPending(s, team, '') };
}

function stopClock(s: SoccerState, now: number): SoccerState {
	return { ...s, clock: { remainingMs: clockRemaining(s.clock, now), runningSince: null } };
}

const lengthMs = (s: SoccerState): number => periodMs(s.rules, periodOf(s));

// keeps a running clock running from `now`, clamped to 0 and the period length
function withRemaining(s: SoccerState, remainingMs: number, now: number): SoccerState {
	const runningSince = s.clock.runningSince === null ? null : now;
	return { ...s, clock: { remainingMs: Math.min(lengthMs(s), Math.max(0, remainingMs)), runningSince } };
}

const goalFor = (s: SoccerState, team: Team, typed: string, now: number): SoccerResult => {
	const from = s.scores[team].score;
	const { name, state } = takeName(s, team, typed);
	const event: GameEvent = { type: 'goal', team, from, to: from + 1, player: name, minute: minuteAt(s, now) };
	return done(patchTeam(state, team, { score: from + 1 }), [event]);
};

const goal: Handler<'goal'> = (s, a, now) => goalFor(s, a.team, a.player, now);

const score: Handler<'score'> = (s, a, now) => {
	if (a.delta === 1) return goalFor(s, a.team, '', now);
	if (a.delta !== -1 || s.scores[a.team].score === 0) return done(s);
	return done(patchTeam(s, a.team, { score: s.scores[a.team].score - 1 }));
};

function cardCounts(t: SoccerTeamState, kind: CardKind): Partial<SoccerTeamState> {
	return kind === 'yellow' ? { yellows: t.yellows + 1 } : { reds: Math.min(PLAYERS_ON_FIELD, t.reds + 1) };
}

const card: Handler<'card'> = (s, a, now) => {
	const { name, state } = takeName(s, a.team, a.player);
	const next = a.coach ? state : patchTeam(state, a.team, cardCounts(s.scores[a.team], a.kind));
	const sentOff = !a.coach && a.kind !== 'yellow';
	const event: GameEvent = {
		type: 'carded', team: a.team, kind: a.kind, player: name, coach: a.coach, minute: minuteAt(s, now),
		playingWith: sentOff ? playingWith(next, a.team) : null,
	};
	return done(next, [event]);
};

const uncard: Handler<'uncard'> = (s, a) => {
	const key = a.kind === 'yellow' ? 'yellows' : 'reds';
	const n = s.scores[a.team][key];
	return n === 0 ? done(s) : done(patchTeam(s, a.team, { [key]: n - 1 }));
};

const pk: Handler<'pk'> = (s, a) => {
	if (!pkAllowed(s, a.team)) return done(s);
	const kicks: Kick[] = [...s.scores[a.team].pk, a.result];
	const next = { ...patchTeam(s, a.team, { pk: kicks }), pkFirst: s.pkFirst ?? a.team };
	return done(next, [{ type: 'pkKick', team: a.team, index: kicks.length - 1 }]);
};

const pkUndo: Handler<'pkUndo'> = (s, a) => {
	const kicks = s.scores[a.team].pk;
	if (kicks.length === 0) return done(s);
	const next = patchTeam(s, a.team, { pk: kicks.slice(0, -1) });
	const empty = next.scores.home.pk.length + next.scores.away.pk.length === 0;
	return done(empty ? { ...next, pkFirst: null } : next);
};

const player: Handler<'player'> = (s, a) => (s.pending[a.team] === a.player ? done(s) : done(withPending(s, a.team, a.player)));

// stops the clock and sets it to the new period's full length; entering FT ends the game
function enter(s: SoccerState, id: string, now: number): SoccerResult {
	if (id === s.period) return done(s);
	const moved = { ...stopClock(s, now), period: id };
	const clock = { remainingMs: periodMs(s.rules, periodOf(moved)), runningSince: null };
	return done({ ...moved, clock }, id === 'FT' ? [{ type: 'final' }] : []);
}

const period: Handler<'period'> = (s, a, now) => {
	if (a.step === 1) return enter(s, nextPeriodId(s), now);
	const list = soccerPeriods(s.rules);
	const i = list.findIndex((p) => p.id === s.period);
	return i > 0 ? enter(s, list[i - 1].id, now) : done(s);
};

const setPeriod: Handler<'setPeriod'> = (s, a, now) =>
	soccerPeriods(s.rules).some((p) => p.id === a.id) ? enter(s, a.id, now) : done(s);

const final: Handler<'final'> = (s, _a, now) => enter(s, 'FT', now);

const clockToggle: Handler<'clockToggle'> = (s, _a, now) => {
	if (!isTimed(periodOf(s))) return done(s);
	if (s.clock.runningSince !== null) return done(stopClock(s, now));
	if (s.clock.remainingMs <= 0) return done(s);
	return done({ ...s, clock: { remainingMs: s.clock.remainingMs, runningSince: now } });
};

const clockSet: Handler<'clockSet'> = (s, a, now) => (isTimed(periodOf(s)) ? done(withRemaining(s, a.ms, now)) : done(s));

const clockNudge: Handler<'clockNudge'> = (s, a, now) =>
	isTimed(periodOf(s)) ? done(withRemaining(s, clockRemaining(s.clock, now) + a.ms, now)) : done(s);

// refuses rules that drop the current period; shortens a clock above the new length
function applyRules(s: SoccerState, rules: SoccerRules, now: number): SoccerResult {
	const next = { ...s, rules };
	if (!soccerPeriods(rules).some((p) => p.id === s.period)) return done(s);
	if (!isTimed(periodOf(next))) return done(next);
	return done(withRemaining(next, clockRemaining(s.clock, now), now));
}

const soccerSetting: Handler<'soccerSetting'> = (s, a, now) => {
	const value = a.key === 'gameType' ? (a.value === 'playoff' ? 'playoff' : 'regular') : Number(a.value);
	if (typeof value === 'number' && !Number.isFinite(value)) return done(s);
	return applyRules(s, { ...s.rules, [a.key]: value }, now);
};

const nfhs: Handler<'nfhs'> = (s, _a, now) => applyRules(s, { ...SOCCER_NFHS, gameType: s.rules.gameType }, now);

// a reset replays the entrance when the bug is visible, as basketball does
const resetGame: Handler<'resetGame'> = (s) => {
	const fresh = freshSoccerGame({ ...s.rules }, { ...s.teams }, s.design);
	return done(fresh, fresh.visible ? [{ type: 'enter' }] : []);
};

// a running clock that reaches 0 holds at 0 with no event
const tick: Handler<'tick'> = (s, _a, now) => {
	const expired = s.clock.runningSince !== null && clockRemaining(s.clock, now) <= 0;
	const held = expired ? { ...s, clock: { remainingMs: 0, runningSince: null } } : s;
	return done(expireNote(held, now));
};

const unchanged = (s: SoccerState): SoccerResult => done(s);
const visible: Handler<'visible'> = (s, a) => toggleVisible(s, a.value);
const replay: Handler<'replay'> = (s) => coreReplay(s);
const design: Handler<'design'> = (s, a) => done(setDesign(s, a.value));
const note: Handler<'note'> = (s, a, now) => done(showNote(s, a.text, a.team, now));
const hideNote: Handler<'hideNote'> = (s) => done(coreHideNote(s));

const HANDLERS: { [K in Action['type']]: Handler<K> } = {
	score, goal, card, uncard, pk, pkUndo, player, setPeriod, final, period, clockToggle, clockSet, clockNudge,
	soccerSetting, nfhs, resetGame, tick, visible, replay, design, note, hideNote,
	setScore: unchanged, foul: unchanged, setFouls: unchanged, doubleFoul: unchanged, resetFouls: unchanged, bonus: unchanged,
	useTimeout: unchanged, giveTimeout: unchanged, setting: unchanged, loadPack: unchanged, dismissPack: unchanged,
};

export function reduceSoccer(s: SoccerState, a: Action, now: number): SoccerResult {
	const handler = HANDLERS[a.type] as (s: SoccerState, a: Action, now: number) => SoccerResult;
	return handler(s, a, now);
}
