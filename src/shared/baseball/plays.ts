import { NOTE_UP_MS } from '../constants';
import { takeName } from '../pending';
import type { GameEvent, Team } from '../types';
import { K_MS } from './constants';
import { inPlay } from './flow';
import { done, noBases, patchTeam, stripEvent, stripText, type BbResult } from './helpers';
import { batting, fielding, forceAdvance, runs } from './rules';
import { DOT, homerHead, withWho } from './text';
import type { BaseballAction, BaseballState, PlayKind } from './types';

const countPitch = (s: BaseballState): BaseballState => {
	const t = s.scores[fielding(s)];
	return patchTeam(s, fielding(s), { pitcher: { ...t.pitcher, pitches: t.pitcher.pitches + 1 } });
};

const clearCount = (s: BaseballState): BaseballState => ({ ...s, balls: 0, strikes: 0 });

// runs go in the current inning's cell, whichever team and half
export function addRuns(s: BaseballState, team: Team, n: number): BaseballState {
	const line = [...s.scores[team].line];
	while (line.length < s.inning) line.push(0);
	line[s.inning - 1] = Math.max(0, line[s.inning - 1] + n);
	return patchTeam(s, team, { line });
}

// a named run gets a strip; an unnamed one counts silently
export function runFor(s: BaseballState, team: Team, text: string | null): BbResult {
	const next = addRuns(s, team, 1);
	const strip = text ? stripText(text, team) : null;
	return done(next, [{ type: 'runs', team, from: runs(s, team), to: runs(next, team), strip }]);
}

// the batter reaches first; forced runners move up and one forced home scores
function reach(s: BaseballState, head: string, who: string): BbResult {
	const team = batting(s);
	const { bases, scored } = forceAdvance(s.bases);
	const next = clearCount({ ...s, bases });
	const text = withWho(head, who) || head;
	return scored ? runFor(next, team, `${text}${DOT}RUN SCORES`) : done(next, [stripEvent(text, team)]);
}

// a double or triple puts the batter on that base and clears the bases ahead
function hit(s: BaseballState, base: 1 | 2 | 3, head: string, who: string): BbResult {
	const team = batting(s);
	const counted = patchTeam(s, team, { hits: s.scores[team].hits + 1 });
	if (base === 1) return reach(counted, head, who);
	const bases: BaseballState['bases'] = base === 2 ? [false, true, s.bases[0]] : [false, false, true];
	return done(clearCount({ ...counted, bases }), who ? [stripEvent(withWho(head, who), team)] : []);
}

function homeRun(s: BaseballState, who: string): BbResult {
	const team = batting(s);
	const n = 1 + s.bases.filter(Boolean).length;
	const next = addRuns(clearCount({ ...patchTeam(s, team, { hits: s.scores[team].hits + 1 }), bases: noBases() }), team, n);
	const head = homerHead(n);
	const strip = stripText(withWho(head, who) || head, team);
	return done(next, [{ type: 'homer', team, from: runs(s, team), to: runs(next, team), word: n === 4 ? 'GRAND SLAM' : 'HOME RUN', strip }]);
}

// the third out ends the half; the line score follows, after the K stamp when one plays
function recordOut(s: BaseballState, now: number, afterK: boolean): BbResult {
	const next = clearCount({ ...s, outs: s.outs + 1 });
	if (next.outs < 3) return done(next);
	const line = s.rules.autoLine ? { on: true, until: now + NOTE_UP_MS + (afterK ? K_MS : 0) } : s.line;
	return done({ ...next, phase: 'break', bases: noBases(), line }, [{ type: 'halfOver', afterK }]);
}

function strikeout(s: BaseballState, looking: boolean, now: number): BbResult {
	const { name, state } = takeName(s, batting(s), '');
	const text = withWho(looking ? 'CALLED STRIKEOUT' : 'STRIKEOUT', name);
	const out = recordOut(state, now, true);
	const event: GameEvent = { type: 'strikeout', looking, strip: text ? stripText(text, fielding(s)) : null };
	return done(out.state, [event, ...out.events]);
}

function walk(s: BaseballState): BbResult {
	const { name, state } = takeName(s, batting(s), '');
	return reach(state, 'WALK', name);
}

function pitched(s: BaseballState, kind: Extract<BaseballAction, { type: 'pitch' }>['kind'], now: number): BbResult {
	if (kind === 'looking') return strikeout(s, true, now);
	if (kind === 'ball') return s.balls + 1 >= 4 ? walk(s) : done({ ...s, balls: s.balls + 1 });
	if (kind === 'foul') return done({ ...s, strikes: Math.min(2, s.strikes + 1) });
	return s.strikes + 1 < 3 ? done({ ...s, strikes: s.strikes + 1 }) : strikeout(s, false, now);
}

export const pitch = (s: BaseballState, a: Extract<BaseballAction, { type: 'pitch' }>, now: number): BbResult =>
	inPlay(s, now, (st) => pitched(countPitch(st), a.kind, now));

const PLAYS: Record<PlayKind, (s: BaseballState, who: string, now: number) => BbResult> = {
	out: (s, _who, now) => recordOut(s, now, false),
	single: (s, who) => hit(s, 1, 'SINGLE', who),
	double: (s, who) => hit(s, 2, 'DOUBLE', who),
	triple: (s, who) => hit(s, 3, 'TRIPLE', who),
	hr: (s, who) => homeRun(s, who),
	walk: (s, who) => reach(s, 'WALK', who),
	ibb: (s, who) => reach(s, 'INTENTIONAL WALK', who),
	hbp: (s, who) => reach(s, 'HIT BY PITCH', who),
	error: (s, who) => reach(patchTeam(s, fielding(s), { errors: s.scores[fielding(s)].errors + 1 }), 'REACHES ON ERROR', who),
};

// an out uses up the pending name; an intentional walk is no pitch
export const play = (s: BaseballState, a: Extract<BaseballAction, { type: 'play' }>, now: number): BbResult =>
	inPlay(s, now, (st) => {
		const counted = a.kind === 'ibb' ? st : countPitch(st);
		const { name, state } = takeName(counted, batting(counted), a.kind === 'out' ? '' : a.player);
		return PLAYS[a.kind](state, name, now);
	});
