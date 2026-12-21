import { describe, it, expect } from 'vitest';
import { BB_DEFAULTS } from '../../src/shared/baseball/constants';
import { freshBaseball, presetFor, runs } from '../../src/shared/baseball/rules';
import { TIEBREAKER_TEXT, changeText, pitcherText } from '../../src/shared/baseball/text';
import type { BaseballRules, BaseballState, BbPhase, Bases, Half } from '../../src/shared/baseball/types';
import { BRANHAM } from '../../src/shared/constants';
import { parseAction } from '../../src/shared/actions';
import { reduce } from '../../src/shared/reducer';
import type { Action, GameEvent, GameState, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const strip = (text: string, team: 'home' | 'away' | null): GameEvent => ({ type: 'strip', text, team, glyphs: [] });

interface Setup { inning?: number; half?: Half; phase?: BbPhase; outs?: number; bases?: Bases; home?: number[]; away?: number[]; rules?: BaseballRules }

function game(o: Setup = {}): BaseballState {
	const s = freshBaseball(o.rules ?? BB_DEFAULTS, { home: BRANHAM, away: AWAY }, 'c');
	return {
		...s, inning: o.inning ?? 1, half: o.half ?? 'top', phase: o.phase ?? 'play', outs: o.outs ?? 0, bases: o.bases ?? [false, false, false],
		scores: { home: { ...s.scores.home, line: o.home ?? [] }, away: { ...s.scores.away, line: o.away ?? [] } },
	};
}

function bb(s: GameState): BaseballState {
	if (s.sport !== 'baseball') throw new Error('not baseball');
	return s;
}
const run = (s: BaseballState, a: Action, now = 1000) => {
	const r = reduce(s, a, now);
	return { state: bb(r.state), events: r.events };
};
const pitch = (kind: 'ball' | 'strike' | 'foul' | 'looking'): Action => ({ type: 'pitch', kind });
const play = (kind: Parameters<typeof playAction>[0], player = ''): Action => playAction(kind, player);
function playAction(kind: 'out' | 'single' | 'double' | 'triple' | 'hr' | 'walk' | 'ibb' | 'hbp' | 'error', player: string): Action {
	return { type: 'play', kind, player };
}
function times(s: BaseballState, a: Action, n: number) {
	let cur = { state: s, events: [] as GameEvent[] };
	for (let i = 0; i < n; i++) {
		const r = run(cur.state, a);
		cur = { state: r.state, events: [...cur.events, ...r.events] };
	}
	return cur;
}
const withCount = (s: BaseballState, balls: number, strikes: number): BaseballState => ({ ...s, balls, strikes });

describe('pitches', () => {
	it('four balls walk the batter, count clears, strip says WALK', () => {
		const r = times(game(), pitch('ball'), 4);
		expect(r.state.bases).toEqual([true, false, false]);
		expect([r.state.balls, r.state.strikes]).toEqual([0, 0]);
		expect(r.events).toContainEqual(strip('WALK', 'away'));
	});
	it('a foul at 0-2 stays 0-2', () => {
		expect(run(withCount(game(), 0, 2), pitch('foul')).state).toMatchObject({ balls: 0, strikes: 2 });
		expect(run(withCount(game(), 0, 0), pitch('foul')).state.strikes).toBe(1);
	});
	it('strike three is a strikeout: out, count clears, looking false', () => {
		const r = run(withCount(game(), 0, 2), pitch('strike'));
		expect(r.state).toMatchObject({ outs: 1, balls: 0, strikes: 0 });
		expect(r.events).toEqual([{ type: 'strikeout', looking: false, strip: null }]);
	});
	it('looking is a strikeout looking', () => {
		expect(run(game(), pitch('looking')).events).toEqual([{ type: 'strikeout', looking: true, strip: null }]);
	});
	it('a named strikeout carries the fielding team color and uses the pending name', () => {
		const s = { ...game(), pending: { home: '', away: '8 j. smith' } };
		const r = run(withCount(s, 0, 2), pitch('strike'));
		expect(r.events[0]).toEqual({ type: 'strikeout', looking: false, strip: { text: 'STRIKEOUT \u00b7 8 J. SMITH', team: 'home', glyphs: [] } });
		expect(r.state.pending.away).toBe('');
		const c = run(s, pitch('looking'));
		expect(c.events[0]).toMatchObject({ strip: { text: 'CALLED STRIKEOUT \u00b7 8 J. SMITH' } });
	});
	it('the fourth ball uses and clears the pending name', () => {
		const s = { ...game(), pending: { home: '', away: '8 j. smith' } };
		const r = run(withCount(s, 3, 0), pitch('ball'));
		expect(r.events).toContainEqual(strip('WALK \u00b7 8 J. SMITH', 'away'));
		expect(r.state.pending.away).toBe('');
	});
	it('a bases-loaded walk by the fourth ball puts the pending name in the strip and clears it', () => {
		const s = { ...game({ bases: [true, true, true] }), pending: { home: '', away: '8 j. smith' } };
		const r = run(withCount(s, 3, 1), pitch('ball'));
		expect(r.events).toContainEqual({ type: 'runs', team: 'away', from: 0, to: 1, strip: { text: 'WALK \u00b7 8 J. SMITH \u00b7 RUN SCORES', team: 'away', glyphs: [] } });
		expect(r.state.pending.away).toBe('');
		expect(r.state.bases).toEqual([true, true, true]);
	});
	it('every pitch counts for the fielding team, an intentional walk does not', () => {
		const a = run(game(), pitch('ball')).state;
		expect(a.scores.home.pitcher.pitches).toBe(1);
		expect(a.scores.away.pitcher.pitches).toBe(0);
		expect(run(a, play('ibb')).state.scores.home.pitcher.pitches).toBe(1);
		expect(run(a, play('single')).state.scores.home.pitcher.pitches).toBe(2);
	});
});

describe('outs and the break', () => {
	it('the third out after a strikeout breaks the half and says afterK', () => {
		const s = { ...game({ outs: 2, bases: [true, true, false] }), balls: 1 };
		const r = run(withCount(s, 0, 2), pitch('strike'));
		expect(r.state).toMatchObject({ phase: 'break', outs: 3, balls: 0, strikes: 0, bases: [false, false, false] });
		expect(r.events).toContainEqual({ type: 'halfOver', afterK: true });
	});
	it('the third out on a play says afterK false', () => {
		const r = run(game({ outs: 2 }), play('out'));
		expect(r.state.phase).toBe('break');
		expect(r.events).toEqual([{ type: 'halfOver', afterK: false }]);
	});
	it('an out uses up the pending name without a strip', () => {
		const s = { ...game(), pending: { home: '', away: '8 j. smith' } };
		const r = run(s, play('out'));
		expect(r.state.pending.away).toBe('');
		expect(r.events).toEqual([]);
	});
	it('autoLine shows the line score for the note time, longer after a strikeout', () => {
		const p = run(game({ outs: 2 }), play('out'), 2000).state;
		expect(p.line).toEqual({ on: true, until: 2000 + 5810 });
		const k = run(withCount(game({ outs: 2 }), 0, 2), pitch('strike'), 2000).state;
		expect(k.line).toEqual({ on: true, until: 2000 + 5810 + 1600 });
		const off = run(game({ outs: 2, rules: { ...BB_DEFAULTS, autoLine: false } }), play('out')).state;
		expect(off.line).toEqual({ on: false, until: null });
	});
	it('tick expires the line score and the note', () => {
		const s = { ...game(), line: { on: true, until: 5000 }, note: { text: 'HI', team: 'none' as const, until: 5000 } };
		expect(run(s, { type: 'tick' }, 4999).state).toBe(s);
		const r = run(s, { type: 'tick' }, 5000).state;
		expect(r.line).toEqual({ on: false, until: null });
		expect(r.note.until).toBeNull();
	});
	it('lineScore toggles with null and sets directly', () => {
		const s = game();
		expect(run(s, { type: 'lineScore', on: null }).state.line).toEqual({ on: true, until: null });
		expect(run(run(s, { type: 'lineScore', on: null }).state, { type: 'lineScore', on: null }).state.line.on).toBe(false);
		expect(run(s, { type: 'lineScore', on: true }).state.line).toEqual({ on: true, until: null });
	});
});

describe('plays', () => {
	it('a walk with the bases loaded scores a run and leaves them loaded', () => {
		const r = run(game({ bases: [true, true, true] }), play('walk'));
		expect(r.state.bases).toEqual([true, true, true]);
		expect(runs(r.state, 'away')).toBe(1);
		expect(r.events).toEqual([{ type: 'runs', team: 'away', from: 0, to: 1, strip: { text: 'WALK \u00b7 RUN SCORES', team: 'away', glyphs: [] } }]);
	});
	it('a double with a runner on first gives second and third', () => {
		expect(run(game({ bases: [true, false, false] }), play('double')).state.bases).toEqual([false, true, true]);
	});
	it('a triple clears the others', () => {
		expect(run(game({ bases: [true, true, false] }), play('triple')).state.bases).toEqual([false, false, true]);
	});
	it('a named double shows a strip, an unnamed one does not', () => {
		expect(run(game(), play('double', '8 j. smith')).events).toEqual([strip('DOUBLE \u00b7 8 J. SMITH', 'away')]);
		expect(run(game(), play('double')).events).toEqual([]);
	});
	it('a home run with runners on first and third scores 3', () => {
		const r = run(game({ bases: [true, false, true] }), play('hr'));
		expect(r.state.bases).toEqual([false, false, false]);
		expect(runs(r.state, 'away')).toBe(3);
		expect(r.events).toEqual([{ type: 'homer', team: 'away', from: 0, to: 3, word: 'HOME RUN', strip: { text: '3-RUN HOME RUN', team: 'away', glyphs: [] } }]);
	});
	it('bases loaded is a grand slam', () => {
		const r = run(game({ bases: [true, true, true] }), play('hr', '8 j. smith'));
		expect(r.events[0]).toMatchObject({ type: 'homer', word: 'GRAND SLAM', to: 4, strip: { text: 'GRAND SLAM \u00b7 8 J. SMITH' } });
	});
	it('hits count for the batting team, errors for the fielding team', () => {
		expect(run(game(), play('single')).state.scores.away.hits).toBe(1);
		expect(run(game({ half: 'bottom' }), play('single')).state.scores.home.hits).toBe(1);
		const e = run(game(), play('error')).state;
		expect(e.scores.home.errors).toBe(1);
		expect(e.bases[0]).toBe(true);
	});
	it('a hit by pitch is a strip, a hit by pitch with forced runner scores', () => {
		expect(run(game(), play('hbp')).events).toEqual([strip('HIT BY PITCH', 'away')]);
		expect(run(game(), play('ibb')).events).toEqual([strip('INTENTIONAL WALK', 'away')]);
	});
});

describe('runs and the line', () => {
	it('a run belongs to the named team, whatever the half', () => {
		const r = run(game({ inning: 3, half: 'top', away: [0, 0, 0], home: [0, 0] }), { type: 'score', team: 'home', delta: 1 });
		expect(r.state.scores.home.line).toEqual([0, 0, 1]);
		expect(r.events).toEqual([{ type: 'runs', team: 'home', from: 0, to: 1, strip: null }]);
	});
	it('a run in the break or after FINAL still counts', () => {
		expect(runs(run(game({ phase: 'break' }), { type: 'score', team: 'away', delta: 1 }).state, 'away')).toBe(1);
		expect(runs(run(game({ phase: 'final' }), { type: 'score', team: 'away', delta: 1 }).state, 'away')).toBe(1);
	});
	it('a run with a pending name has a strip and clears it', () => {
		const s = { ...game(), pending: { home: '', away: '8 j. smith' } };
		const r = run(s, { type: 'score', team: 'away', delta: 1 });
		expect(r.events).toEqual([{ type: 'runs', team: 'away', from: 0, to: 1, strip: { text: 'RUN SCORES \u00b7 8 J. SMITH', team: 'away', glyphs: [] } }]);
		expect(r.state.pending.away).toBe('');
	});
	it('a single in the bottom counts the hit for home', () => {
		expect(run(game({ inning: 3, half: 'bottom' }), play('single')).state.scores.home.hits).toBe(1);
	});
	it('-1 removes the latest run, at 0 returns the same object, other deltas are inert', () => {
		const s = game({ inning: 3, home: [2, 0, 1] });
		expect(run(s, { type: 'score', team: 'home', delta: -1 }).state.scores.home.line).toEqual([2, 0, 0]);
		expect(run(run(s, { type: 'score', team: 'home', delta: -1 }).state, { type: 'score', team: 'home', delta: -1 }).state.scores.home.line).toEqual([1, 0, 0]);
		const zero = game();
		expect(reduce(zero, { type: 'score', team: 'home', delta: -1 }, 0).state).toBe(zero);
		expect(reduce(zero, { type: 'score', team: 'home', delta: 3 }, 0).state).toBe(zero);
	});
});

describe('halves', () => {
	it('a pitch in the break starts the next half first', () => {
		const r = run(game({ inning: 3, half: 'top', phase: 'break', outs: 3 }), pitch('ball'));
		expect(r.state).toMatchObject({ inning: 3, half: 'bottom', phase: 'play', outs: 0, balls: 1 });
		expect(r.events).toEqual([{ type: 'halfStart' }]);
		expect(r.state.scores.away.pitcher.pitches).toBe(1);
	});
	it('the next half hides the line score and clears count, outs and bases', () => {
		const s = { ...game({ phase: 'break', outs: 3 }), balls: 2, line: { on: true, until: 9999 } };
		const r = run(s, { type: 'period', step: 1 }).state;
		expect(r).toMatchObject({ half: 'bottom', phase: 'play', outs: 0, balls: 0, strikes: 0, bases: [false, false, false], line: { on: false, until: null } });
	});
	it('period +1 after the bottom of the 7th with home ahead goes to FINAL', () => {
		const s = game({ inning: 7, half: 'bottom', phase: 'break', outs: 3, home: [0, 0, 0, 0, 0, 0, 1] });
		const r = run(s, { type: 'period', step: 1 }, 100);
		expect(r.state).toMatchObject({ phase: 'final', endedBy: 'reg', inning: 7 });
		expect(r.events[0]).toEqual({ type: 'final' });
		expect(r.state.line).toEqual({ on: true, until: 100 + 5810 });
	});
	it('Next half in play ends a decided game even with two outs', () => {
		const s = game({ inning: 7, half: 'bottom', outs: 2, away: [0, 0, 0, 0, 0, 0, 2], home: [] });
		expect(run(s, { type: 'period', step: 1 }).state).toMatchObject({ phase: 'final', endedBy: 'reg' });
	});
	it('Next half in the bottom of the 5th with away +11 is FINAL by the run rule', () => {
		const s = game({ inning: 5, half: 'bottom', outs: 1, away: [0, 0, 0, 0, 11], home: [] });
		const r = run(s, { type: 'period', step: 1 });
		expect(r.state).toMatchObject({ phase: 'final', endedBy: 'run' });
		expect(r.events[1]).toMatchObject({ text: 'FINAL \u00b7 WILLOW GLEN WINS 11-0 \u00b7 RUN RULE' });
	});
	it('Next half in the top of the 7th with Branham ahead is FINAL', () => {
		const s = game({ inning: 7, half: 'top', outs: 1, home: [0, 0, 0, 0, 0, 0, 1] });
		expect(run(s, { type: 'period', step: 1 }).state).toMatchObject({ phase: 'final', endedBy: 'reg' });
	});
	it('a tie in the bottom of the 7th goes to the top of the 8th', () => {
		const s = game({ inning: 7, half: 'bottom', outs: 3, phase: 'break', away: [0, 0, 0, 0, 0, 0, 1], home: [0, 0, 0, 0, 0, 0, 1] });
		expect(run(s, { type: 'period', step: 1 }).state).toMatchObject({ phase: 'play', inning: 8, half: 'top' });
	});
	it('the next half clears the batting team pending name, not the other', () => {
		const s = { ...game({ inning: 2, half: 'top', outs: 3, phase: 'break' }), pending: { home: '7 kim', away: '8 j. smith' } };
		expect(run(s, { type: 'period', step: 1 }).state.pending).toEqual({ home: '7 kim', away: '' });
		const b = { ...game({ inning: 2, half: 'bottom', outs: 3, phase: 'break' }), pending: { home: '7 kim', away: '8 j. smith' } };
		expect(run(b, { type: 'period', step: 1 }).state.pending).toEqual({ home: '', away: '8 j. smith' });
	});
	it('period +1 during play is the next half', () => {
		expect(run(game({ inning: 3, outs: 1 }), { type: 'period', step: 1 }).state).toMatchObject({ half: 'bottom', inning: 3, outs: 0 });
		expect(run(game({ inning: 3, half: 'bottom' }), { type: 'period', step: 1 }).state).toMatchObject({ half: 'top', inning: 4 });
	});
	it('period +1 after FINAL returns the same object', () => {
		const s = game({ phase: 'final' });
		expect(reduce(s, { type: 'period', step: 1 }, 0).state).toBe(s);
	});
	it('back a half: top of the 1st same object; play to previous half; break to the half just ended; FINAL to where it was', () => {
		const first = game();
		expect(reduce(first, { type: 'period', step: -1 }, 0).state).toBe(first);
		expect(run(game({ inning: 3, half: 'top', outs: 1 }), { type: 'period', step: -1 }).state).toMatchObject({ inning: 2, half: 'bottom', phase: 'play', outs: 0 });
		expect(run(game({ inning: 3, half: 'bottom', outs: 1 }), { type: 'period', step: -1 }).state).toMatchObject({ inning: 3, half: 'top', phase: 'play' });
		const b = run({ ...game({ inning: 3, half: 'top', phase: 'break', outs: 3 }), balls: 1 }, { type: 'period', step: -1 }).state;
		expect(b).toMatchObject({ inning: 3, half: 'top', phase: 'play', outs: 0, balls: 0 });
		expect(run(game({ phase: 'final', inning: 7, half: 'bottom', outs: 3 }), { type: 'period', step: -1 }).state).toMatchObject({ phase: 'break', inning: 7, half: 'bottom', outs: 3, endedBy: null });
		expect(run(game({ phase: 'final', inning: 7, half: 'bottom', outs: 1 }), { type: 'period', step: -1 }).state).toMatchObject({ phase: 'play', inning: 7, half: 'bottom', outs: 1, endedBy: null });
	});
	it('back a half and undo FINAL take the line score down', () => {
		const up = { line: { on: true, until: 9999 } };
		expect(run({ ...game({ inning: 3, half: 'top', phase: 'break', outs: 3 }), ...up }, { type: 'period', step: -1 }).state.line).toEqual({ on: false, until: null });
		expect(run({ ...game({ inning: 3, half: 'bottom', outs: 1 }), ...up }, { type: 'period', step: -1 }).state.line).toEqual({ on: false, until: null });
		expect(run({ ...game({ phase: 'final', inning: 7, half: 'bottom' }), ...up }, { type: 'final' }).state.line).toEqual({ on: false, until: null });
	});
	it('a pitch in a break when the game is over goes to FINAL', () => {
		const s = game({ inning: 7, half: 'bottom', phase: 'break', outs: 3, home: [0, 0, 0, 0, 0, 0, 1] });
		const r = run(s, pitch('ball'));
		expect(r.state).toMatchObject({ phase: 'final', endedBy: 'reg', balls: 0 });
		expect(r.events[0]).toEqual({ type: 'final' });
	});
	it('softball playoff bottom of the 10th also starts with a runner on second', () => {
		const rules: BaseballRules = { ...BB_DEFAULTS, mode: 'softball', gameType: 'playoff', ...presetFor('softball', 'playoff') };
		const s = game({ inning: 10, half: 'top', phase: 'break', outs: 3, rules, home: Array(10).fill(0), away: Array(10).fill(0) });
		const r = run(s, pitch('ball'));
		expect(r.state).toMatchObject({ inning: 10, half: 'bottom', bases: [false, true, false] });
		expect(r.events).toEqual([{ type: 'halfStart' }, strip(TIEBREAKER_TEXT, 'home')]);
	});
	it('softball playoff starts the top of the 10th with a runner on second and a strip', () => {
		const rules: BaseballRules = { ...BB_DEFAULTS, mode: 'softball', gameType: 'playoff', ...presetFor('softball', 'playoff') };
		const r = run(game({ inning: 9, half: 'bottom', phase: 'break', outs: 3, rules, home: Array(9).fill(0), away: Array(9).fill(0) }), pitch('ball'));
		expect(r.state).toMatchObject({ inning: 10, half: 'top', bases: [false, true, false] });
		expect(r.events).toEqual([{ type: 'halfStart' }, strip(TIEBREAKER_TEXT, 'away')]);
	});
});

describe('final', () => {
	it('final from play is called, again returns to the break', () => {
		const f = run(game({ inning: 2, away: [1, 0], home: [0, 3] }), { type: 'final' }, 500);
		expect(f.state).toMatchObject({ phase: 'final', endedBy: 'called' });
		expect(f.events).toEqual([{ type: 'final' }, strip('FINAL \u00b7 BRANHAM WINS 3-1', 'home')]);
		expect(run(f.state, { type: 'final' }).state).toMatchObject({ phase: 'play', inning: 2, endedBy: null });
	});
	it('Final twice in play keeps half, outs and runner; an away home run then counts for away', () => {
		const s = game({ inning: 3, outs: 2, bases: [false, false, true] });
		const back = run(run(s, { type: 'final' }).state, { type: 'final' }).state;
		expect(back).toMatchObject({ phase: 'play', inning: 3, half: 'top', outs: 2, bases: [false, false, true], balls: 0, strikes: 0 });
		const hr = run(back, play('hr')).state;
		expect(runs(hr, 'away')).toBe(2);
		expect(runs(hr, 'home')).toBe(0);
	});
	it('Final from MID or END returns there', () => {
		const mid = game({ inning: 3, half: 'top', phase: 'break', outs: 3 });
		expect(run(run(mid, { type: 'final' }).state, { type: 'final' }).state).toMatchObject({ phase: 'break', half: 'top', outs: 3 });
		const end = game({ inning: 3, half: 'bottom', phase: 'break', outs: 3 });
		expect(run(run(end, { type: 'final' }).state, { type: 'period', step: -1 }).state).toMatchObject({ phase: 'break', half: 'bottom', outs: 3 });
	});
	it('walk-off and run rule are recorded', () => {
		const s = game({ inning: 7, half: 'bottom', away: [0, 0, 0, 0, 0, 0, 0], home: [0, 0, 0, 0, 0, 0, 1] });
		expect(run(s, { type: 'final' }).state.endedBy).toBe('walkoff');
		const rr = game({ inning: 5, half: 'top', phase: 'break', away: [0, 0, 0, 0, 0], home: [4, 0, 0, 3, 3] });
		const f = run(rr, { type: 'final' });
		expect(f.state.endedBy).toBe('run');
		expect(f.events[1]).toMatchObject({ text: 'FINAL \u00b7 BRANHAM WINS 10-0 \u00b7 RUN RULE' });
	});
	it('a pitch after FINAL changes nothing', () => {
		const s = game({ phase: 'final' });
		expect(reduce(s, pitch('ball'), 0).state).toBe(s);
		expect(reduce(s, play('single'), 0).state).toBe(s);
	});
});

describe('pitchers and stats', () => {
	it('pitchingChange resets the pitcher and strips the new name', () => {
		const s = game();
		const r = run({ ...s, scores: { ...s.scores, home: { ...s.scores.home, pitcher: { name: 'X', pitches: 40 } } } }, { type: 'pitchingChange', team: 'home', name: '14 A. Lee' });
		expect(r.state.scores.home.pitcher).toEqual({ name: '14 A. LEE', pitches: 0 });
		expect(r.events).toEqual([strip(changeText('14 A. LEE'), 'home')]);
	});
	it('an empty name strips the team name', () => {
		expect(run(game(), { type: 'pitchingChange', team: 'home', name: '' }).events).toEqual([strip('PITCHING CHANGE \u00b7 BRANHAM', 'home')]);
	});
	it('showPitcher emits the pitcher strip', () => {
		const s = game();
		const named = { ...s, scores: { ...s.scores, away: { ...s.scores.away, pitcher: { name: '9 B. Ray', pitches: 47 } } } };
		expect(run(named, { type: 'showPitcher', team: 'away' }).events).toEqual([strip(pitcherText('9 B. Ray', 47), 'away')]);
	});
	it('stat and pitches clamp at 0 and return the same object when unchanged', () => {
		const s = game();
		expect(run(s, { type: 'stat', team: 'home', key: 'hits', delta: 1 }).state.scores.home.hits).toBe(1);
		expect(reduce(s, { type: 'stat', team: 'home', key: 'errors', delta: -1 }, 0).state).toBe(s);
		expect(run(s, { type: 'pitches', team: 'home', delta: 1 }).state.scores.home.pitcher.pitches).toBe(1);
		expect(reduce(s, { type: 'pitches', team: 'home', delta: -1 }, 0).state).toBe(s);
	});
});

describe('count, bases and settings', () => {
	it('countFix clamps and works only in play', () => {
		const s = game();
		expect(run(s, { type: 'countFix', field: 'balls', delta: 1 }).state.balls).toBe(1);
		expect(run(withCount(s, 3, 0), { type: 'countFix', field: 'balls', delta: 1 }).state.balls).toBe(3);
		const two = game({ outs: 2 });
		expect(reduce(two, { type: 'countFix', field: 'outs', delta: 1 }, 0).state).toBe(two);
		expect(reduce(s, { type: 'countFix', field: 'strikes', delta: -1 }, 0).state).toBe(s);
		const brk = game({ phase: 'break', outs: 3 });
		expect(reduce(brk, { type: 'countFix', field: 'outs', delta: -1 }, 0).state).toBe(brk);
	});
	it('base toggles a runner in play only; clearBases clears', () => {
		const s = game();
		const on = run(s, { type: 'base', index: 1 }).state;
		expect(on.bases).toEqual([false, true, false]);
		expect(run(on, { type: 'base', index: 1 }).state.bases).toEqual([false, false, false]);
		const brk = game({ phase: 'break' });
		expect(reduce(brk, { type: 'base', index: 0 }, 0).state).toBe(brk);
		expect(run(on, { type: 'clearBases' }).state.bases).toEqual([false, false, false]);
		expect(reduce(s, { type: 'clearBases' }, 0).state).toBe(s);
	});
	it('bbSetting mode loads that preset; other keys set one value', () => {
		const r = run(game(), { type: 'bbSetting', key: 'mode', value: 'softball' }).state.rules;
		expect(r).toMatchObject({ mode: 'softball', ...presetFor('softball', 'regular'), innings: 7 });
		const p = run(game({ rules: r }), { type: 'bbSetting', key: 'gameType', value: 'playoff' }).state.rules;
		expect(p).toMatchObject({ gameType: 'playoff', tbInn: 10 });
		expect(run(game(), { type: 'bbSetting', key: 'innings', value: 9 }).state.rules.innings).toBe(9);
		expect(run(game(), { type: 'bbSetting', key: 'autoLine', value: false }).state.rules.autoLine).toBe(false);
	});
	it('bbSetting ignores values outside the range or choices', () => {
		const s = game();
		for (const [key, value] of [['innings', 13], ['innings', 'x'], ['pitchLimit', -1], ['mode', 'cricket'], ['gameType', 'x'], ['autoLine', 'yes'], ['tbInn', 1.5]] as const) {
			expect(reduce(s, { type: 'bbSetting', key, value }, 0).state).toBe(s);
		}
	});
	it('nfhs reloads the preset for the current mode and type', () => {
		const s = game({ rules: { ...BB_DEFAULTS, rr1Runs: 3, pitchLimit: 50 } });
		expect(run(s, { type: 'nfhs' }).state.rules).toEqual(BB_DEFAULTS);
	});
	it('resetGame keeps the rules and replays the entrance', () => {
		const rules = { ...BB_DEFAULTS, innings: 9 };
		const r = run(game({ rules, inning: 5, away: [1, 2] }), { type: 'resetGame' });
		expect(r.state).toMatchObject({ inning: 1, rules });
		expect(r.state.scores.away.line).toEqual([]);
		expect(r.events).toEqual([{ type: 'enter' }]);
	});
	it('player sets the pending name; clock actions are not handled', () => {
		const s = game();
		expect(run(s, { type: 'player', team: 'away', player: '8 j' }).state.pending.away).toBe('8 j');
		expect(reduce(s, { type: 'clockToggle' }, 0).state).toBe(s);
	});
});

describe('baseball action parsing', () => {
	it('accepts each action', () => {
		const ok: unknown[] = [
			{ type: 'pitch', kind: 'looking' }, { type: 'play', kind: 'hr', player: ' 8 J. Smith ' }, { type: 'countFix', field: 'outs', delta: -1 },
			{ type: 'base', index: 2 }, { type: 'clearBases' }, { type: 'stat', team: 'home', key: 'errors', delta: 1 },
			{ type: 'pitches', team: 'away', delta: -1 }, { type: 'pitchingChange', team: 'home', name: '14 A. Lee' },
			{ type: 'showPitcher', team: 'home' }, { type: 'lineScore', on: null }, { type: 'lineScore', on: true },
			{ type: 'bbSetting', key: 'mode', value: 'softball' }, { type: 'bbSetting', key: 'innings', value: 9 }, { type: 'bbSetting', key: 'autoLine', value: false },
		];
		for (const a of ok) expect(parseAction(a), JSON.stringify(a)).not.toBeNull();
		expect(parseAction({ type: 'play', kind: 'hr', player: ' 8 J. Smith ' })).toEqual({ type: 'play', kind: 'hr', player: '8 J. Smith' });
	});
	it('rejects bad values', () => {
		const bad: unknown[] = [
			{ type: 'play', kind: 'bunt', player: '' }, { type: 'base', index: 3 }, { type: 'countFix', field: 'runs', delta: 1 },
			{ type: 'countFix', field: 'outs', delta: 2 }, { type: 'bbSetting', key: 'nope', value: 1 }, { type: 'bbSetting', key: 'innings', value: 13 },
			{ type: 'bbSetting', key: 'mode', value: 'x' }, { type: 'pitch', kind: 'bunt' }, { type: 'stat', team: 'home', key: 'runs', delta: 1 },
			{ type: 'pitches', team: 'home', delta: 0 }, { type: 'pitchingChange', team: 'home', name: 'x'.repeat(23) }, { type: 'lineScore', on: 'yes' },
			{ type: 'play', kind: 'out', player: 'x'.repeat(23) },
		];
		for (const a of bad) expect(parseAction(a), JSON.stringify(a)).toBeNull();
	});
});

function deepFreeze<T>(o: T): T {
	if (typeof o === 'object' && o !== null && !Object.isFrozen(o)) {
		Object.freeze(o);
		Object.values(o).forEach(deepFreeze);
	}
	return o;
}

const EVERY_ACTION: Action[] = [
	pitch('ball'), pitch('strike'), pitch('foul'), pitch('looking'),
	...(['out', 'single', 'double', 'triple', 'hr', 'walk', 'ibb', 'hbp', 'error'] as const).map((k) => play(k, '8 j. smith')),
	{ type: 'countFix', field: 'balls', delta: 1 }, { type: 'countFix', field: 'outs', delta: -1 },
	{ type: 'base', index: 1 }, { type: 'clearBases' },
	{ type: 'stat', team: 'home', key: 'hits', delta: 1 }, { type: 'pitches', team: 'away', delta: 1 },
	{ type: 'pitchingChange', team: 'home', name: '14 a. lee' }, { type: 'showPitcher', team: 'away' },
	{ type: 'lineScore', on: null }, { type: 'bbSetting', key: 'innings', value: 9 }, { type: 'bbSetting', key: 'mode', value: 'softball' },
	{ type: 'nfhs' }, { type: 'resetGame' }, { type: 'tick' },
	{ type: 'score', team: 'home', delta: 1 }, { type: 'score', team: 'away', delta: -1 }, { type: 'player', team: 'away', player: '7 kim' },
	{ type: 'period', step: 1 }, { type: 'period', step: -1 }, { type: 'final' }, { type: 'visible' }, { type: 'replay' },
	{ type: 'design', value: 'b' }, { type: 'note', text: 'HI', team: 'home' }, { type: 'hideNote' },
];

describe('no handler changes its input', () => {
	it('every action leaves a deep-frozen state alone, in play, in a break and at FINAL', () => {
		const starts = [
			{ ...game({ inning: 3, outs: 1, bases: [true, true, false], away: [1, 0, 2], home: [0, 3] }), pending: { home: '7 kim', away: '8 j. smith' }, balls: 2, strikes: 2 },
			game({ inning: 7, half: 'bottom', phase: 'break', outs: 3, home: [0, 0, 0, 0, 0, 0, 1] }),
			game({ phase: 'final', inning: 7, half: 'bottom' }),
		];
		for (const start of starts) {
			for (const a of EVERY_ACTION) {
				const frozen = deepFreeze(structuredClone(start));
				expect(() => reduce(frozen, a, 1000), `${a.type} in ${start.phase}`).not.toThrow();
			}
		}
	});
});
