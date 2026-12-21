import { describe, it, expect } from 'vitest';
import { reduce } from '../../src/shared/reducer';
import { freshGame } from '../../src/shared/rules';
import { freshSoccerGame, nextKicker } from '../../src/shared/soccer/rules';
import { BRANHAM, NFHS, SOCCER_NFHS } from '../../src/shared/constants';
import type { Action, GameState, Kick, SoccerRules, SoccerState, Team, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const TEAMS = { home: BRANHAM, away: AWAY };
const PLAYOFF: SoccerRules = { ...SOCCER_NFHS, gameType: 'playoff' };
const game = (r: SoccerRules = SOCCER_NFHS): SoccerState => freshSoccerGame(r, TEAMS, 'c');
const run = (s: GameState, a: Action, now = 0) => reduce(s, a, now);
const soc = (s: GameState): SoccerState => {
	if (s.sport !== 'soccer') throw new Error('not soccer');
	return s;
};
const goal = (team: Team, player = ''): Action => ({ type: 'goal', team, player });

function at(period: string, home: number, away: number, ms = 0, r: SoccerRules = SOCCER_NFHS): SoccerState {
	const s = game(r);
	return { ...s, period, clock: { remainingMs: ms, runningSince: null }, scores: { home: { ...s.scores.home, score: home }, away: { ...s.scores.away, score: away } } };
}
const K = (str: string): Kick[] => [...str].map((c) => (c === 'm' ? 'make' : 'miss'));
function shootout(home: string, away: string, first: Team | null = 'away'): SoccerState {
	const s = at('PK', 1, 1, 0, PLAYOFF);
	return { ...s, pkFirst: first, scores: { home: { ...s.scores.home, pk: K(home) }, away: { ...s.scores.away, pk: K(away) } } };
}

describe('goal and score', () => {
	it('goal at 23:41 left in 1H is the 17th minute, player upper-cased', () => {
		const s = at('1H', 0, 0, 23 * 60000 + 41000);
		const r = run(s, goal('home', '8 J. Smith'));
		expect(soc(r.state).scores.home.score).toBe(1);
		expect(r.events).toEqual([{ type: 'goal', team: 'home', from: 0, to: 1, player: '8 J. SMITH', minute: 17 }]);
	});
	it('two goals in a row give 2 and two events', () => {
		const a = run(game(), goal('home'));
		const b = run(a.state, goal('home'));
		expect(soc(b.state).scores.home.score).toBe(2);
		expect([...a.events, ...b.events]).toHaveLength(2);
	});
	it('goal outside a play period has no minute', () => {
		expect(run(at('HT', 0, 0), goal('away')).events[0]).toMatchObject({ type: 'goal', minute: null });
	});
	it('score -1 from 0 stays 0 with no event, same object', () => {
		const s = game();
		const r = run(s, { type: 'score', team: 'home', delta: -1 });
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('score -1 takes a goal away with no event', () => {
		const r = run(at('1H', 2, 0, 1000), { type: 'score', team: 'home', delta: -1 });
		expect(soc(r.state).scores.home.score).toBe(1);
		expect(r.events).toEqual([]);
	});
	it('score +1 is a goal with an empty player', () => {
		const r = run(game(), { type: 'score', team: 'away', delta: 1 });
		expect(soc(r.state).scores.away.score).toBe(1);
		expect(r.events[0]).toMatchObject({ type: 'goal', team: 'away', player: '' });
	});
	it('score +2 returns the same object', () => {
		const s = game();
		const r = run(s, { type: 'score', team: 'home', delta: 2 });
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
});

describe('pending player names', () => {
	const typed = (s: GameState, team: Team, player: string) => run(s, { type: 'player', team, player }).state;
	it('player sets pending as typed with no event', () => {
		const r = run(game(), { type: 'player', team: 'home', player: '8 J. Smith ' });
		expect(soc(r.state).pending).toEqual({ home: '8 J. Smith ', away: '' });
		expect(r.events).toEqual([]);
	});
	it('a goal with no player uses the trimmed pending name and clears it', () => {
		const r = run(typed(game(), 'home', '8 J. Smith '), goal('home'));
		expect(r.events[0]).toMatchObject({ player: '8 J. SMITH' });
		expect(soc(r.state).pending.home).toBe('');
	});
	it('a goal with its own player uses it and still clears pending', () => {
		const r = run(typed(game(), 'home', 'Pending'), goal('home', 'Own'));
		expect(r.events[0]).toMatchObject({ player: 'OWN' });
		expect(soc(r.state).pending.home).toBe('');
	});
	it('a card uses and clears pending the same way', () => {
		const r = run(typed(game(), 'home', ' 5 Lee'), { type: 'card', team: 'home', kind: 'yellow', player: '', coach: false });
		expect(r.events[0]).toMatchObject({ type: 'carded', player: '5 LEE' });
		expect(soc(r.state).pending.home).toBe('');
	});
	it('home events leave pending.away alone', () => {
		const s = typed(typed(game(), 'home', 'A'), 'away', 'B');
		expect(soc(run(s, goal('home')).state).pending).toEqual({ home: '', away: 'B' });
	});
	it('score -1, uncard and pk leave pending names alone', () => {
		const base = typed(typed(at('PK', 2, 0, 0, PLAYOFF), 'home', 'A'), 'away', 'B');
		const withCard = { ...soc(base), scores: { ...soc(base).scores, home: { ...soc(base).scores.home, yellows: 1 } } };
		const pending = { home: 'A', away: 'B' };
		expect(soc(run(base, { type: 'score', team: 'home', delta: -1 }).state).pending).toEqual(pending);
		expect(soc(run(withCard, { type: 'uncard', team: 'home', kind: 'yellow' }).state).pending).toEqual(pending);
		expect(soc(run(base, { type: 'pk', team: 'home', result: 'make' }).state).pending).toEqual(pending);
	});
	it('resetGame clears both', () => {
		const s = typed(typed(game(), 'home', 'A'), 'away', 'B');
		expect(soc(run(s, { type: 'resetGame' }).state).pending).toEqual({ home: '', away: '' });
	});
});

describe('cards', () => {
	const card = (s: SoccerState, kind: 'yellow' | 'second' | 'red', coach = false) =>
		run(s, { type: 'card', team: 'home', kind, player: '7 Ray', coach });
	it('yellow adds a yellow, playingWith null', () => {
		const r = card(at('1H', 0, 0, 60000), 'yellow');
		expect(soc(r.state).scores.home).toMatchObject({ yellows: 1, reds: 0 });
		expect(r.events[0]).toEqual({ type: 'carded', team: 'home', kind: 'yellow', player: '7 RAY', coach: false, minute: 40, playingWith: null });
	});
	it('red and second add a red, no yellow, playingWith 10', () => {
		for (const kind of ['red', 'second'] as const) {
			const r = card(game(), kind);
			expect(soc(r.state).scores.home).toMatchObject({ yellows: 0, reds: 1 });
			expect(r.events[0]).toMatchObject({ kind, playingWith: 10 });
		}
	});
	it('a coach card changes no count', () => {
		const s = game();
		const r = card(s, 'red', true);
		expect(soc(r.state).scores).toEqual(s.scores);
		expect(r.events[0]).toMatchObject({ coach: true, playingWith: null });
	});
	it('reds cap at 11', () => {
		let s: GameState = game();
		for (let i = 0; i < 13; i++) s = card(soc(s), 'red').state as SoccerState;
		expect(soc(s).scores.home.reds).toBe(11);
	});
	it('uncard floors at 0 with no event, same object', () => {
		const s = game();
		const r = run(s, { type: 'uncard', team: 'home', kind: 'red' });
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('uncard takes one off', () => {
		const s = soc(card(game(), 'red').state);
		expect(soc(run(s, { type: 'uncard', team: 'home', kind: 'red' }).state).scores.home.reds).toBe(0);
	});
});

describe('penalty kicks', () => {
	it('refused outside PK', () => {
		const s = game();
		expect(run(s, { type: 'pk', team: 'home', result: 'make' }).state).toBe(s);
	});
	it('refused after a winner', () => {
		const s = shootout('mmm', 'mmm', 'home');
		const won = shootout('mmmm', 'xxxx', 'home');
		expect(run(won, { type: 'pk', team: 'away', result: 'make' })).toEqual({ state: won, events: [] });
		expect(run(won, { type: 'pk', team: 'away', result: 'make' }).state).toBe(won);
		expect(run(s, { type: 'pk', team: 'home', result: 'make' }).state).not.toBe(s);
	});
	it('first kick sets pkFirst and emits its index', () => {
		const r = run(at('PK', 1, 1, 0, PLAYOFF), { type: 'pk', team: 'away', result: 'make' });
		expect(soc(r.state).pkFirst).toBe('away');
		expect(r.events).toEqual([{ type: 'pkKick', team: 'away', index: 0 }]);
	});
	it('a kick by the team not up is recorded and order follows the counts', () => {
		const s = shootout('m', '', 'home');
		const r = run(s, { type: 'pk', team: 'home', result: 'miss' });
		expect(soc(r.state).scores.home.pk).toEqual(['make', 'miss']);
		expect(r.events).toEqual([{ type: 'pkKick', team: 'home', index: 1 }]);
		expect(nextKicker(soc(r.state))).toBe('away');
		const off = run(shootout('m', 'm', 'home'), { type: 'pk', team: 'away', result: 'miss' });
		expect(nextKicker(soc(off.state))).toBe('home');
	});
	it('pkUndo pops the last kick and clears pkFirst when both are empty', () => {
		const a = run(at('PK', 1, 1, 0, PLAYOFF), { type: 'pk', team: 'home', result: 'make' });
		const b = run(a.state, { type: 'pkUndo', team: 'home' });
		expect(soc(b.state).scores.home.pk).toEqual([]);
		expect(soc(b.state).pkFirst).toBeNull();
		expect(nextKicker(soc(b.state))).toBeNull();
		expect(run(b.state, { type: 'pkUndo', team: 'home' }).state).toBe(b.state);
	});
	it('pkUndo of an off-turn kick restores the next kicker', () => {
		const s = shootout('m', '', 'home');
		const kicked = run(s, { type: 'pk', team: 'home', result: 'miss' }).state;
		expect(nextKicker(soc(kicked))).toBe('away');
		expect(nextKicker(soc(run(kicked, { type: 'pkUndo', team: 'home' }).state))).toBe(nextKicker(s));
		const flipped = run(shootout('m', 'm', 'home'), { type: 'pk', team: 'away', result: 'miss' }).state;
		expect(nextKicker(soc(run(flipped, { type: 'pkUndo', team: 'away' }).state))).toBe('home');
	});
	it('pkUndo keeps pkFirst while a kick remains', () => {
		const s = shootout('mm', 'm', 'home');
		expect(soc(run(s, { type: 'pkUndo', team: 'home' }).state).pkFirst).toBe('home');
	});
});

describe('periods', () => {
	const next = (s: SoccerState) => run(s, { type: 'period', step: 1 });
	it('1H -> HT -> 2H set the clock', () => {
		const a = next(at('1H', 0, 0, 5));
		expect(soc(a.state).period).toBe('HT');
		expect(a.state.clock).toEqual({ remainingMs: 600000, runningSince: null });
		expect(soc(next(soc(a.state)).state).clock.remainingMs).toBe(2400000);
	});
	it('a running clock stops on entering a period', () => {
		const s = { ...at('1H', 0, 0, 5000), clock: { remainingMs: 5000, runningSince: 0 } };
		expect(next(s).state.clock.runningSince).toBeNull();
	});
	it('2H with a leader goes to FT with a final event', () => {
		const r = next(at('2H', 2, 1));
		expect(soc(r.state).period).toBe('FT');
		expect(r.events).toEqual([{ type: 'final' }]);
	});
	it('2H tied goes ER, then OT1, OTB2, OT2, FT (regular)', () => {
		const path: string[] = [];
		let s = at('2H', 1, 1);
		for (let i = 0; i < 5; i++) { s = soc(next(s).state); path.push(s.period); }
		expect(path).toEqual(['ER', 'OT1', 'OTB2', 'OT2', 'FT']);
	});
	it('playoff tie goes through PK to FT', () => {
		let s = at('OT2', 1, 1, 0, PLAYOFF);
		s = soc(next(s).state);
		expect(s.period).toBe('PK');
		expect(next(s).state).toMatchObject({ period: 'FT' });
	});
	it('OT clock is the overtime length', () => {
		expect(next(at('ER', 1, 1)).state.clock.remainingMs).toBe(600000);
	});
	it('period -1 from HT goes to 1H; from 1H is unchanged', () => {
		expect(soc(run(at('HT', 0, 0), { type: 'period', step: -1 }).state).period).toBe('1H');
		const s = at('1H', 0, 0);
		expect(run(s, { type: 'period', step: -1 }).state).toBe(s);
	});
	it('period +1 at FT is the same object', () => {
		const s = at('FT', 1, 0);
		expect(next(s).state).toBe(s);
	});
	it('setPeriod to an unknown id is the same object; a known id jumps', () => {
		const s = at('1H', 0, 0);
		expect(run(s, { type: 'setPeriod', id: 'PK' }).state).toBe(s);
		expect(soc(run(s, { type: 'setPeriod', id: '2H' }).state).period).toBe('2H');
	});
	it('final from 2H goes to FT with the event; at FT unchanged', () => {
		const r = run(at('2H', 1, 1), { type: 'final' });
		expect(soc(r.state).period).toBe('FT');
		expect(r.events).toEqual([{ type: 'final' }]);
		const f = at('FT', 1, 1);
		expect(run(f, { type: 'final' })).toEqual({ state: f, events: [] });
		expect(run(f, { type: 'final' }).state).toBe(f);
	});
});

describe('clock', () => {
	it('clockToggle starts, then stops folding elapsed time', () => {
		const a = run(at('1H', 0, 0, 60000), { type: 'clockToggle' }, 1000);
		expect(a.state.clock).toEqual({ remainingMs: 60000, runningSince: 1000 });
		expect(run(a.state, { type: 'clockToggle' }, 11000).state.clock).toEqual({ remainingMs: 50000, runningSince: null });
	});
	it('clockToggle at 0 does not start', () => {
		const s = at('1H', 0, 0, 0);
		expect(run(s, { type: 'clockToggle' }, 5).state).toBe(s);
	});
	it('clockToggle in ER is the same object', () => {
		const s = at('ER', 1, 1);
		expect(run(s, { type: 'clockToggle' }).state).toBe(s);
	});
	it('clockSet clamps to the period length', () => {
		expect(run(at('1H', 0, 0, 1000), { type: 'clockSet', ms: 50 * 60000 }).state.clock.remainingMs).toBe(2400000);
	});
	it('clockSet is ignored in a break period', () => {
		const s = at('ER', 1, 1);
		expect(run(s, { type: 'clockSet', ms: 5000 }).state).toBe(s);
	});
	it('clockNudge clamps at 0', () => {
		expect(run(at('1H', 0, 0, 30000), { type: 'clockNudge', ms: -60000 }).state.clock.remainingMs).toBe(0);
	});
	it('clockNudge clamps at the period length', () => {
		expect(run(at('HT', 0, 0, 599000), { type: 'clockNudge', ms: 60000 }).state.clock.remainingMs).toBe(600000);
	});
	it('tick at 0 stops the clock with no events', () => {
		const s = { ...at('1H', 0, 0, 1000), clock: { remainingMs: 1000, runningSince: 0 } };
		const r = run(s, { type: 'tick' }, 5000);
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
		expect(r.events).toEqual([]);
	});
	it('tick with nothing to change is the same object', () => {
		const s = at('1H', 0, 0, 5000);
		expect(run(s, { type: 'tick' }, 10).state).toBe(s);
		const running = { ...s, clock: { remainingMs: 5000, runningSince: 0 } };
		expect(run(running, { type: 'tick' }, 10).state).toBe(running);
	});
	it('tick expires a note', () => {
		const s = { ...at('1H', 0, 0, 5000), note: { text: 'X', team: 'none' as const, until: 100 } };
		expect(run(s, { type: 'tick' }, 200).state.note.until).toBeNull();
	});
});

describe('rules and shared actions', () => {
	const setting = (s: SoccerState, key: keyof SoccerRules, value: number | string) => run(s, { type: 'soccerSetting', key, value });
	it('gameType regular during PK is refused', () => {
		const s = at('PK', 1, 1, 0, PLAYOFF);
		expect(setting(s, 'gameType', 'regular').state).toBe(s);
	});
	it('otPeriods 1 during OT2 is refused', () => {
		const s = at('OT2', 1, 1, 1000);
		expect(setting(s, 'otPeriods', 1).state).toBe(s);
	});
	it('halfMin 30 during 1H with 35:00 left clamps to 30:00', () => {
		const r = setting(at('1H', 0, 0, 35 * 60000), 'halfMin', 30);
		expect(soc(r.state).rules.halfMin).toBe(30);
		expect(r.state.clock.remainingMs).toBe(30 * 60000);
	});
	it('a longer half leaves the clock alone', () => {
		expect(setting(at('1H', 0, 0, 35 * 60000), 'halfMin', 45).state.clock.remainingMs).toBe(35 * 60000);
	});
	it('gameType playoff adds PK to the list', () => {
		expect(soc(setting(game(), 'gameType', 'playoff').state).rules.gameType).toBe('playoff');
	});
	it('nfhs keeps the game type', () => {
		const s = { ...game({ ...SOCCER_NFHS, gameType: 'playoff', halfMin: 35 }) };
		expect(soc(run(s, { type: 'nfhs' }).state).rules).toEqual({ ...SOCCER_NFHS, gameType: 'playoff' });
	});
	it('resetGame keeps rules, teams and design and emits enter', () => {
		const s = { ...at('2H', 3, 1, 5, PLAYOFF), design: 'b' as const };
		const r = run(s, { type: 'resetGame' });
		expect(r.state).toEqual({ ...freshSoccerGame(PLAYOFF, TEAMS, 'b') });
		expect(r.events).toEqual([{ type: 'enter' }]);
	});
	it('visible, replay, design and note work', () => {
		expect(run(game(), { type: 'visible', value: false })).toMatchObject({ events: [{ type: 'exit' }] });
		expect(run(game(), { type: 'replay' }).events).toEqual([{ type: 'enter' }]);
		expect(run(game(), { type: 'design', value: 'b' }).state.design).toBe('b');
		const n = run(game(), { type: 'note', text: 'HI', team: 'home' }, 10).state;
		expect(n.note).toMatchObject({ text: 'HI', team: 'home' });
		expect(run(n, { type: 'hideNote' }).state.note.until).toBeNull();
	});
});

describe('sport mismatch', () => {
	const basketballOnly: Action[] = [
		{ type: 'setScore', team: 'home', value: 5 }, { type: 'foul', team: 'home', delta: 1 }, { type: 'setFouls', team: 'home', value: 2 },
		{ type: 'doubleFoul' }, { type: 'resetFouls' }, { type: 'bonus', team: 'home', mode: 'on' },
		{ type: 'useTimeout', team: 'home', kind: '60' }, { type: 'giveTimeout', team: 'home', kind: '60' },
		{ type: 'setting', key: 'periodMin', value: 5 },
	];
	const soccerOnly: Action[] = [
		goal('home', 'x'), { type: 'card', team: 'home', kind: 'yellow', player: '', coach: false },
		{ type: 'uncard', team: 'home', kind: 'red' }, { type: 'pk', team: 'home', result: 'make' }, { type: 'pkUndo', team: 'home' },
		{ type: 'setPeriod', id: '2H' }, { type: 'final' }, { type: 'player', team: 'home', player: 'x' },
		{ type: 'soccerSetting', key: 'halfMin', value: 30 },
	];
	it.each(basketballOnly)('soccer ignores basketball action $type', (a) => {
		const s = game();
		const r = run(s, a);
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it.each(soccerOnly)('basketball ignores soccer action $type', (a) => {
		const s = freshGame(NFHS, TEAMS, 'b');
		const r = run(s, a);
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
});
