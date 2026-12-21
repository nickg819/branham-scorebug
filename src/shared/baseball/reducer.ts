import { coreHandlers, expireTimed, restarted, runHandlers } from '../core';
import type { HandlerMap } from '../core';
import { setPending } from '../pending';
import type { Action, Team } from '../types';
import { backHalf, finish, nextHalf } from './flow';
import { done, noBases, patchTeam, stripEvent, type BbResult } from './helpers';
import { play, pitch, runFor } from './plays';
import { ruleOk } from './parsers';
import { freshBaseball, presetFor } from './rules';
import { DOT, changeText, pitcherText, withWho } from './text';
import type { BaseballRules, BaseballState } from './types';

type Handler<K extends Action['type']> = (s: BaseballState, a: Extract<Action, { type: K }>, now: number) => BbResult;

const MAX: Record<'balls' | 'strikes' | 'outs', number> = { balls: 3, strikes: 2, outs: 2 };
const bump = (n: number, d: number): number => Math.max(0, n + d);

// a run for the named team, any time; the team's pending name goes in the strip
const addRun = (s: BaseballState, team: Team): BbResult => {
	const who = s.pending[team].trim();
	return runFor(setPending(s, team, ''), team, withWho('RUN SCORES', who));
};

// takes the team's latest run off the line
function removeRun(s: BaseballState, team: Team): BbResult {
	const line = [...s.scores[team].line];
	const i = line.findLastIndex((n) => n > 0);
	if (i < 0) return done(s);
	line[i] -= 1;
	return done(patchTeam(s, team, { line }));
}

const score: Handler<'score'> = (s, a) => (a.delta === 1 ? addRun(s, a.team) : a.delta === -1 ? removeRun(s, a.team) : done(s));

const player: Handler<'player'> = (s, a) => (s.pending[a.team] === a.player ? done(s) : done(setPending(s, a.team, a.player)));

const period: Handler<'period'> = (s, a, now) => (a.step === 1 ? nextHalf(s, now) : backHalf(s));

const final: Handler<'final'> = (s, _a, now) => (s.phase === 'final' ? backHalf(s) : finish(s, now));

const countFix: Handler<'countFix'> = (s, a) => {
	const n = Math.min(MAX[a.field], bump(s[a.field], a.delta));
	return s.phase !== 'play' || n === s[a.field] ? done(s) : done({ ...s, [a.field]: n });
};

const base: Handler<'base'> = (s, a) => {
	if (s.phase !== 'play') return done(s);
	const bases = [...s.bases] as BaseballState['bases'];
	bases[a.index] = !bases[a.index];
	return done({ ...s, bases });
};

const clearBases: Handler<'clearBases'> = (s) => (s.bases.some(Boolean) ? done({ ...s, bases: noBases() }) : done(s));

const stat: Handler<'stat'> = (s, a) => {
	const n = bump(s.scores[a.team][a.key], a.delta);
	return n === s.scores[a.team][a.key] ? done(s) : done(patchTeam(s, a.team, { [a.key]: n }));
};

const pitches: Handler<'pitches'> = (s, a) => {
	const p = s.scores[a.team].pitcher;
	const n = bump(p.pitches, a.delta);
	return n === p.pitches ? done(s) : done(patchTeam(s, a.team, { pitcher: { ...p, pitches: n } }));
};

const pitchingChange: Handler<'pitchingChange'> = (s, a) => {
	const who = a.name.trim().toUpperCase();
	const text = who ? changeText(who) : `PITCHING CHANGE${DOT}${s.teams[a.team].name.toUpperCase()}`;
	return done(patchTeam(s, a.team, { pitcher: { name: who, pitches: 0 } }), [stripEvent(text, a.team)]);
};

const showPitcher: Handler<'showPitcher'> = (s, a) => {
	const p = s.scores[a.team].pitcher;
	return done(s, [stripEvent(pitcherText(p.name || s.teams[a.team].name, p.pitches), a.team)]);
};

const lineScore: Handler<'lineScore'> = (s, a) => {
	const on = a.on ?? !s.line.on;
	return on === s.line.on && s.line.until === null ? done(s) : done({ ...s, line: { on, until: null } });
};

// mode or game type loads that combination's preset
function withRules(s: BaseballState, rules: BaseballRules): BbResult {
	const same = Object.keys(rules).every((k) => rules[k as keyof BaseballRules] === s.rules[k as keyof BaseballRules]);
	return same ? done(s) : done({ ...s, rules });
}

const bbSetting: Handler<'bbSetting'> = (s, a) => {
	if (!ruleOk(a.key, a.value)) return done(s);
	const rules = { ...s.rules, [a.key]: a.value };
	return withRules(s, a.key === 'mode' || a.key === 'gameType' ? { ...rules, ...presetFor(rules.mode, rules.gameType) } : rules);
};

const nfhs: Handler<'nfhs'> = (s) => withRules(s, { ...s.rules, ...presetFor(s.rules.mode, s.rules.gameType) });

const resetGame: Handler<'resetGame'> = (s) => restarted(s, freshBaseball({ ...s.rules }, { ...s.teams }, s.design));

// the line score and the note come down at their time
const tick: Handler<'tick'> = (s, _a, now) => {
	const expired = s.line.on && s.line.until !== null && s.line.until <= now;
	return done(expireTimed(expired ? { ...s, line: { on: false, until: null } } : s, now));
};

const HANDLERS: HandlerMap<BaseballState> = {
	...coreHandlers<BaseballState>(),
	score, player, period, final, pitch, play, countFix, base, clearBases, stat, pitches,
	pitchingChange, showPitcher, lineScore, bbSetting, nfhs, resetGame, tick,
};

export const reduceBaseball = (s: BaseballState, a: Action, now: number): BbResult => runHandlers(HANDLERS, s, a, now);
