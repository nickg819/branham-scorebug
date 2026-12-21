import { NOTE_UP_MS } from '../constants';
import { setPending } from '../pending';
import type { GameEvent, Team } from '../types';
import { done, noBases, stripEvent, type BbResult } from './helpers';
import { batting, endReason, runs, startsWithRunner } from './rules';
import { TIEBREAKER_TEXT, finalText } from './text';
import type { BaseballState } from './types';

const CLEAR = { outs: 0, balls: 0, strikes: 0 };
const LINE_DOWN = { on: false, until: null };

// Final from any phase; the line score comes up with the result strip
export function finish(s: BaseballState, now: number): BbResult {
	const next: BaseballState = {
		...s, phase: 'final', balls: 0, strikes: 0, endedBy: endReason(s)?.kind ?? 'called',
		line: { on: true, until: now + NOTE_UP_MS },
	};
	const d = runs(next, 'home') - runs(next, 'away');
	const leader: Team | null = d > 0 ? 'home' : d < 0 ? 'away' : null;
	const names = { home: s.teams.home.name, away: s.teams.away.name };
	return done(next, [{ type: 'final' }, stripEvent(finalText(next, names), leader)]);
}

// the game ending takes the place of the next half
export function nextHalf(s: BaseballState, now: number): BbResult {
	if (s.phase === 'final') return done(s);
	const over = endReason(s) ? s : { ...s, phase: 'break' as const };
	if (endReason(over)) return finish(over, now);
	const toTop = s.half === 'bottom';
	const inning = toTop ? s.inning + 1 : s.inning;
	const tie = startsWithRunner(s.rules, inning);
	const next: BaseballState = {
		...setPending(s, batting(s), ''), ...CLEAR, inning, half: toTop ? 'top' : 'bottom', phase: 'play',
		bases: tie ? [false, true, false] : noBases(), line: LINE_DOWN,
	};
	const events: GameEvent[] = [{ type: 'halfStart' }];
	if (tie) events.push(stripEvent(TIEBREAKER_TEXT, batting(next)));
	return done(next, events);
}

// FINAL returns to the play or break it came from, a break to the half that just ended, play to the half before
export function backHalf(s: BaseballState): BbResult {
	if (s.phase === 'final') {
		return done({ ...s, ...CLEAR, outs: s.outs, line: LINE_DOWN, phase: s.outs < 3 ? 'play' : 'break', endedBy: null });
	}
	const clear = { ...CLEAR, bases: noBases(), line: LINE_DOWN };
	if (s.phase === 'break') return done({ ...s, ...clear, phase: 'play' });
	if (s.half === 'bottom') return done({ ...s, ...clear, half: 'top' });
	return s.inning > 1 ? done({ ...s, ...clear, inning: s.inning - 1, half: 'bottom' }) : done(s);
}

// a press during a break starts the next half first; false when the game is over
export function inPlay(s: BaseballState, now: number, press: (s: BaseballState) => BbResult): BbResult {
	const start = s.phase === 'break' ? nextHalf(s, now) : done(s);
	if (start.state.phase !== 'play') return start;
	const r = press(start.state);
	return done(r.state, [...start.events, ...r.events]);
}
