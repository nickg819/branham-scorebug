import { coreHandlers, expireTimed, restarted, runHandlers } from '../core';
import type { CoreResult, HandlerMap } from '../core';
import { toggleClock, withRemaining } from '../countdown';
import { setPending, takeName } from '../pending';
import { cueCard } from '../show';
import { clockRemaining, other } from '../rules';
import type { Action, Clock, GameEvent, StripText, Team } from '../types';
import { VB_NFHS } from './constants';
import {
	CARD_SPEC, freshVolleyball, hasMajority, matchWinner, newSet, phaseOf, points, server, setWinner, setsWon, needed,
} from './rules';
import { callText, cardText, matchWonText, setStartText, setWonText, subText } from './text';
import type { VbSet, VolleyballEvent, VolleyballRules, VolleyballState } from './types';

export type VolleyballResult = CoreResult<VolleyballState>;
type Handler<K extends Action['type']> = (s: VolleyballState, a: Extract<Action, { type: K }>, now: number) => VolleyballResult;

const STOPPED: Clock = { remainingMs: 0, runningSince: null };
const SUB_WARN = 3;

const done = (state: VolleyballState, events: GameEvent[] = []): VolleyballResult => ({ state, events });
const strip = (text: string, team: Team, glyphs: StripText['glyphs'] = []): GameEvent => ({ type: 'strip', text, team, glyphs });

function patchSet(s: VolleyballState, patch: Partial<VbSet>): VolleyballState {
	return { ...s, sets: s.sets.map((set, i) => (i === s.cur ? { ...set, ...patch } : set)) };
}

// the next set's first server alternates from the one before it
const addSets = (sets: VbSet[], upTo: number): VbSet[] => {
	const list = [...sets];
	while (list.length <= upTo) list.push(newSet(other(list[list.length - 1].first)));
	return list;
};

// sets skipped by hand can leave the match winner short in the set count, so the last set's points stand in for it
function wonCallout(s: VolleyballState, winner: Team): NonNullable<VolleyballEvent['won']> {
	const name = s.teams[winner].name;
	const set = s.sets[s.cur];
	const ended = matchWinner(s) === winner;
	const line = `${points(set, winner)}-${points(set, other(winner))}`;
	const tally = ended && hasMajority(s, winner) ? `${setsWon(s, winner)}-${setsWon(s, other(winner))}` : line;
	const text = ended ? matchWonText(name, tally) : setWonText(name, s.cur + 1, line);
	return { word: ended ? 'MATCH' : `SET ${s.cur + 1}`, who: `${name} WINS ${tally}`.toUpperCase(), strip: { text, team: winner, glyphs: [] } };
}

// a set that just ended starts its break countdown
const startBreak = (s: VolleyballState, now: number): VolleyballState =>
	phaseOf(s) === 'break' ? { ...s, clock: { remainingMs: s.rules.breakMin * 60000, runningSince: now } } : s;

// one rally to `team`; a point during play also ends any timeout and may end the set
function rally(s: VolleyballState, team: Team, now: number, say: StripText | null = null): VolleyballResult {
	if (phaseOf(s) !== 'play') return done(s);
	const set = s.sets[s.cur];
	const sideOut = server(set) !== team;
	const played = { ...patchSet(s, { log: [...set.log, team], serve: null }), timeout: null, clock: STOPPED };
	const winner = setWinner(played.rules, played.sets[played.cur], played.cur);
	const next = startBreak(played, now);
	const to = points(next.sets[next.cur], team);
	return done(next, [{ type: 'rally', team, to, sideOut, say, won: winner ? wonCallout(next, winner) : null }]);
}

const point: Handler<'point'> = (s, a, now) => rally(s, a.team, now);

const score: Handler<'score'> = (s, a, now) => {
	if (a.delta === 1) return rally(s, a.team, now);
	return a.delta === -1 ? unpoint(s, a, now) : done(s);
};

// takes back the team's latest point; reopening a set stops the break countdown, and ending one clears the timeout
function unpoint(s: VolleyballState, a: { team: Team }, now: number): VolleyballResult {
	const set = s.sets[s.cur];
	const i = set.log.lastIndexOf(a.team);
	if (i < 0) return done(s);
	const log = set.log.filter((_, k) => k !== i);
	const next = patchSet(s, { log, serve: null });
	if (phaseOf(s) !== 'play' && phaseOf(next) === 'play') return done({ ...next, clock: STOPPED });
	if (phaseOf(s) === 'play' && phaseOf(next) !== 'play') return done(startBreak({ ...next, timeout: null, clock: STOPPED }, now));
	return done(next);
}

const vbCall: Handler<'vbCall'> = (s, a, now) => {
	if (phaseOf(s) !== 'play') return done(s);
	const { name, state } = takeName(s, a.team, a.player);
	const say = { text: callText(a.call, name || s.teams[a.team].name), team: a.team, glyphs: [] };
	return rally(state, a.team, now, say);
};

const vbCard: Handler<'vbCard'> = (s, a, now) => {
	const spec = CARD_SPEC[a.kind];
	const { name, state } = a.coach ? { name: '', state: s } : takeName(s, a.team, a.player);
	const who = a.coach ? `${s.teams[a.team].name} COACH` : name || s.teams[a.team].name;
	const scores = spec.point && phaseOf(s) === 'play';
	const text = cardText(a.kind, who, scores ? s.teams[other(a.team)].name : null);
	if (scores) return rally(state, other(a.team), now, { text, team: a.team, glyphs: spec.glyphs });
	return done(state, [strip(text, a.team, spec.glyphs)]);
};

const teamTimeout: Handler<'teamTimeout'> = (s, a, now) => {
	const used = s.sets[s.cur].to[a.team];
	if (phaseOf(s) !== 'play' || s.timeout || used >= s.rules.toPerSet) return done(s);
	const to = { ...s.sets[s.cur].to, [a.team]: used + 1 };
	const next = { ...patchSet(s, { to }), timeout: a.team, clock: { remainingMs: s.rules.toSec * 1000, runningSince: now } };
	return done(next, [{ type: 'teamTimeout', team: a.team, left: s.rules.toPerSet - used - 1 }]);
};

const teamTimeoutBack: Handler<'teamTimeoutBack'> = (s, a) => {
	const to = s.sets[s.cur].to;
	if (to[a.team] === 0) return done(s);
	const back = patchSet(s, { to: { ...to, [a.team]: to[a.team] - 1 } });
	return done(s.timeout === a.team ? { ...back, timeout: null, clock: STOPPED } : back);
};

const endTimeout = (s: VolleyballState): VolleyballResult => (s.timeout ? done({ ...s, timeout: null, clock: STOPPED }) : done(s));

const sub: Handler<'sub'> = (s, a) => {
	const max = s.rules.subsPerSet;
	const subs = s.sets[s.cur].subs;
	const n = Math.min(max, Math.max(0, subs[a.team] + a.step));
	if (n === subs[a.team]) return done(s);
	const next = patchSet(s, { subs: { ...subs, [a.team]: n } });
	return done(next, a.step > 0 && n >= max - SUB_WARN ? [strip(subText(s.teams[a.team].name, n, max), a.team)] : []);
};

const serve: Handler<'serve'> = (s, a) => {
	const set = s.sets[s.cur];
	if (phaseOf(s) !== 'play' || server(set) === a.team) return done(s);
	return done(patchSet(s, set.log.length ? { serve: a.team } : { first: a.team }));
};

// going to a set starts any sets before it that were never played, and clears the timeout and clock
function goToSet(s: VolleyballState, index: number): VolleyballResult {
	if (index === s.cur || index < 0 || index >= s.rules.bestOf) return done(s);
	return done({ ...s, sets: addSets(s.sets, index), cur: index, timeout: null, clock: STOPPED });
}

// the set count changed by hand, for sets not scored here; it can end the match or reopen it
const setsWonBy: Handler<'setsWon'> = (s, a, now) => {
	const n = setsWon(s, a.team) + a.step;
	const phase = phaseOf(s);
	if (n < 0 || (a.step > 0 && phase === 'final')) return done(s);
	const next = { ...s, adj: { ...s.adj, [a.team]: s.adj[a.team] + a.step } };
	return done(phaseOf(next) === phase ? next : startBreak({ ...next, timeout: null, clock: STOPPED }, now));
};

const setSet: Handler<'setSet'> = (s, a) => goToSet(s, a.index);

// a set opened earlier keeps its serve, timeouts and subs, even with no points yet
function nextSet(s: VolleyballState): VolleyballResult {
	if (phaseOf(s) !== 'break') return done(s);
	const index = s.cur + 1;
	const next = { ...s, sets: addSets(s.sets, index), cur: index, timeout: null, clock: STOPPED };
	const first = server(next.sets[index]);
	return done(next, [strip(setStartText(s.rules, index, s.teams[first].name), first)]);
}

const period: Handler<'period'> = (s, a) => (a.step === 1 ? nextSet(s) : goToSet(s, s.cur - 1));

const clockToggle: Handler<'clockToggle'> = (s, _a, now) => {
	if (s.timeout) return endTimeout(s);
	return phaseOf(s) === 'break' ? done(toggleClock(s, now)) : done(s);
};

const clockSet: Handler<'clockSet'> = (s, a, now) => (phaseOf(s) === 'break' ? done(withRemaining(s, a.ms, now)) : done(s));

const clockNudge: Handler<'clockNudge'> = (s, a, now) =>
	phaseOf(s) === 'break' ? done(withRemaining(s, clockRemaining(s.clock, now) + a.ms, now)) : done(s);

// a countdown that reaches 0 ends its timeout, or holds the break at 0, with no event
const tick: Handler<'tick'> = (s, _a, now) => {
	const expired = s.clock.runningSince !== null && clockRemaining(s.clock, now) <= 0;
	return done(expireTimed(expired ? { ...s, timeout: null, clock: STOPPED } : s, now));
};

// a new format drops sets past the limit and re-derives the phase; a countdown stays only while its timeout or break does
function applyRules(s: VolleyballState, rules: VolleyballRules): VolleyballResult {
	if ((Object.keys(rules) as (keyof VolleyballRules)[]).every((k) => rules[k] === s.rules[k])) return done(s);
	const cur = Math.min(s.cur, rules.bestOf - 1);
	const next = { ...s, rules, cur, sets: s.sets.slice(0, rules.bestOf) };
	const keepsClock = phaseOf(next) === (next.timeout ? 'play' : 'break');
	return done(keepsClock ? next : { ...next, timeout: null, clock: STOPPED });
}

const vbSetting: Handler<'vbSetting'> = (s, a) => applyRules(s, { ...s.rules, [a.key]: a.value });

const nfhs: Handler<'nfhs'> = (s) => applyRules(s, { ...VB_NFHS, bestOf: s.rules.bestOf });

const hist: Handler<'hist'> = (s, a) => (s.hist === a.mode ? done(s) : done({ ...s, hist: a.mode }));

const player: Handler<'player'> = (s, a) => (s.pending[a.team] === a.player ? done(s) : done(setPending(s, a.team, a.player)));

const resetGame: Handler<'resetGame'> = (s) => restarted(s, freshVolleyball({ ...s.rules }, { ...s.teams }, s.design));

const HANDLERS: HandlerMap<VolleyballState> = {
	...coreHandlers<VolleyballState>(),
	point, unpoint, score, vbCall, vbCard, teamTimeout, teamTimeoutBack, endTimeout, sub, serve,
	setSet, setsWon: setsWonBy, period, clockToggle, clockSet, clockNudge, tick, vbSetting, nfhs, hist, player, resetGame,
};

// a point that ends a set brings its card up by itself; playing again, or a correction by hand, takes it down
function cueShow(prev: VolleyballState, next: VolleyballState, now: number): VolleyballState {
	const [was, phase] = [phaseOf(prev), phaseOf(next)];
	const moved = next.cur !== prev.cur;
	if (was === phase && !moved) return next;
	const scored = !moved && next.sets[next.cur].log.length > prev.sets[prev.cur].log.length;
	const card = !scored || phase === 'play' ? null : phase === 'break' ? 'halftime' : 'final';
	const show = cueCard(next.show, card, now);
	return show === next.show ? next : { ...next, show };
}

export function reduceVolleyball(s: VolleyballState, a: Action, now: number): VolleyballResult {
	const r = runHandlers(HANDLERS, s, a, now);
	return r.state === s ? r : { ...r, state: cueShow(s, r.state, now) };
}
