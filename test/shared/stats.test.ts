import { describe, expect, it } from 'vitest';
import { parseAction } from '../../src/shared/actions';
import { DEFAULT_PACK } from '../../src/shared/gamepack';
import { IDLE_GAME } from '../../src/shared/idle';
import { reduce } from '../../src/shared/reducer';
import { readTable } from '../../src/shared/stat-table';
import { SPORT_STATS, STAT_HOLD_MS, samePlayer, statPlayers, statView, topicsWithStats } from '../../src/shared/stats';
import type { Action, GameState, Sport } from '../../src/shared/types';

const game = (sport: Sport): GameState => IDLE_GAME[sport](DEFAULT_PACK.teams as never);
const run = (s: GameState, now: number, ...actions: Action[]): GameState => actions.reduce((st, a) => reduce(st, a, now).state, s);
const paste = (s: GameState, text: string): GameState => run(s, 1000, { type: 'saveStats', sport: s.sport, rows: readTable(text, s.sport).rows });
const id = (s: GameState, name: string): string => statPlayers(s.show, s.sport).find((p) => p.name === name)?.id ?? '';

const BASKETBALL = [
	'#\tName\tGP\tPts\tFTM\tFTA\tStl',
	'24\tK. Tanger(So)\t8\t80\t9\t12\t0',
	'30\tJ. Short(Jr)\t8\t88\t0\t0\t0',
	'3\tO. Ikeda-lee(Jr)\t8\t60\t2\t4\t0',
	'\tSeason Totals\t8\t228\t11\t16\t0',
].join('\n');

describe('reading a pasted table', () => {
	it('takes tabs, skips the totals row and drops the class year', () => {
		const t = readTable(BASKETBALL, 'basketball');
		expect(t.error).toBe('');
		expect(t.rows).toHaveLength(3);
		expect(t.rows[0]).toEqual({ num: '24', name: 'K. Tanger', values: { gp: 8, pts: 80, ftm: 9, fta: 12, stl: 0 } });
	});
	it('takes commas, quoted names last-first, and no number column', () => {
		expect(readTable('Player,Points,FT%\n"Short, Jackson",87,.812', 'basketball').rows)
			.toEqual([{ num: '', name: 'Jackson Short', values: { pts: 87, ftp: 81.2 } }]);
	});
	it('joins several tables pasted at once', () => {
		const t = readTable('#\tName\tK\n28\tG. Joshi\t238\n#\tName\tD\n28\tG. Joshi\t208', 'volleyball');
		expect(t.rows).toEqual([{ num: '28', name: 'G. Joshi', values: { kills: 238, digs: 208 } }]);
	});
	it('reads a whole copied web page, with its headings one to a line', () => {
		const page = 'Stats\nPlayer Stats\nTeam Stats\n#\nName\nGP\nMPG\nPPG\nSeason Totals\t8\t0\t60.9\n24\tK. Tanger(So)\t8\t0\t10.5\n30\tJ. Short(Jr)\t8\t0\t11.0\nPrint \nAbout us';
		const t = readTable(page, 'basketball');
		expect(t.error).toBe('');
		expect(t.rows).toEqual([{ num: '24', name: 'K. Tanger', values: { gp: 8, ppg: 10.5 } }, { num: '30', name: 'J. Short', values: { gp: 8, ppg: 11 } }]);
	});
	it('says what is wrong', () => {
		expect(readTable('hello', 'basketball').error).toContain('No heading row');
		expect(readTable('#\tName\tPts', 'basketball').error).toContain('No players');
	});
	it('reads G as goals in soccer and games in basketball', () => {
		expect(readTable('Name\tG\nA. Lee\t4', 'soccer').rows[0].values).toEqual({ goals: 4 });
		expect(readTable('Name\tG\nA. Lee\t4', 'basketball').rows[0].values).toEqual({ gp: 4 });
	});
	it('no two stats of a sport share a heading', () => {
		for (const s of Object.values(SPORT_STATS)) {
			const all = Object.values(s.stats).flatMap((d) => d.columns);
			expect(new Set(all).size).toBe(all.length);
		}
	});
});

describe('matching a table to the roster', () => {
	it('needs the same number, last name and first initial', () => {
		const tanger = { num: '24', name: 'Keegan Tanger' };
		expect(samePlayer(tanger, { num: '24', name: 'K. Tanger' })).toBe(true);
		expect(samePlayer(tanger, { num: '24', name: 'TANGER' })).toBe(true);
		expect(samePlayer(tanger, { num: '', name: 'Keegan Tanger' })).toBe(true);
		expect(samePlayer(tanger, { num: '', name: 'Tanger' })).toBe(false);
		expect(samePlayer(tanger, { num: '24', name: 'K. Fore' })).toBe(false);
		expect(samePlayer({ num: '2', name: 'H. Borbons' }, { num: '4', name: 'B. Borbons' })).toBe(false);
	});
	it('another team’s table never lands on the roster’s players', () => {
		const s = paste(game('basketball'), '#\tName\tPts\n24\tMaya Lopez\t50');
		expect(topicsWithStats(s.show, 'basketball', id(s, 'Keegan Tanger'))).toEqual([]);
		expect(statPlayers(s.show, 'basketball')).toHaveLength(15);
	});
	it('a sport with no roster lists whoever was pasted, with or without numbers in the table', () => {
		const s = paste(game('soccer'), '#\tPlayer\tGoals\n24\tKylee Fore\t8\n00\tSam Erickson\t\n0\tLucy Freccero\t');
		expect(statPlayers(s.show, 'soccer').map((p) => p.num)).toEqual(['00', '0', '24']);
		expect(topicsWithStats(s.show, 'soccer', id(s, 'Sam Erickson'))).toEqual([]);
	});
});

describe('what a graphic says', () => {
	const s = paste(game('basketball'), BASKETBALL);
	it('works out the average and the place on the team', () => {
		expect(statView(s.show, 'basketball', id(s, 'Jackson Short'), 'scoring')).toEqual({
			num: '30', name: 'Jackson Short', title: 'SEASON SCORING', foot: 'LEADS THE TEAM IN POINTS',
			stats: [{ value: '11.0', label: 'POINTS PER GAME' }, { value: '88', label: 'POINTS' }, { value: '8', label: 'GAMES' }],
		});
		expect(statView(s.show, 'basketball', id(s, 'Keegan Tanger'), 'freethrows')?.stats[0]).toEqual({ value: '75%', label: 'FREE THROWS' });
	});
	it('offers only topics with a number above 0', () => {
		expect(topicsWithStats(s.show, 'basketball', id(s, 'Jackson Short'))).toEqual(['scoring']);
		expect(topicsWithStats(s.show, 'basketball', id(s, 'Keegan Tanger'))).toEqual(['scoring', 'freethrows']);
		expect(topicsWithStats(s.show, 'basketball', id(s, 'Isaiah Reed'))).toEqual([]);
	});
	it('calls a tie a tie', () => {
		const t = paste(game('volleyball'), '#\tName\tK\n1\tA. One\t5\n2\tB. Two\t5\n3\tC. Three\t1');
		expect(statView(t.show, 'volleyball', id(t, 'A. One'), 'attack')?.foot).toBe('TIED FOR THE TEAM LEAD IN KILLS');
		expect(statView(t.show, 'volleyball', id(t, 'C. Three'), 'attack')?.foot).toBe('THIRD ON THE TEAM IN KILLS');
	});
});

describe('on the air', () => {
	const s = paste(game('basketball'), BASKETBALL);
	const short = id(s, 'Jackson Short');
	const show = (form: 'panel' | 'line', player = short): Action => ({ type: 'showStat', form, player, topic: 'scoring' });

	it('goes up, comes down on a second press, and times out', () => {
		const up = run(s, 0, show('panel'));
		expect(up.show.stat).toEqual({ form: 'panel', player: short, topic: 'scoring', until: STAT_HOLD_MS.panel });
		expect(run(up, 5, show('panel')).show.stat).toBeNull();
		expect(run(up, STAT_HOLD_MS.panel, { type: 'tick' }).show.stat).toBeNull();
	});
	it('a player with no stats never goes up', () => {
		expect(reduce(s, show('panel', id(s, 'Isaiah Reed')), 0).state).toBe(s);
	});
	it('the stat line and a lower third replace each other', () => {
		const line = run(s, 0, { type: 'addMessage', text: 'HI', show: true }, show('line'));
		expect([line.show.lower, line.show.stat?.form]).toEqual([null, 'line']);
		const msg = run(line, 1, { type: 'lower', kind: 'message' });
		expect([msg.show.lower?.kind, msg.show.stat]).toEqual(['message', null]);
	});
	it('Clear and a new game take it down and keep the stats', () => {
		for (const type of ['clearShow', 'resetGame'] as const) {
			const after = run(s, 0, show('panel'), { type });
			expect(after.show.stat).toBeNull();
			expect(after.show.stats).toEqual(s.show.stats);
		}
	});
	it('a second paste adds to the first; clearing removes the sport’s stats', () => {
		const more = paste(s, '#\tName\tReb\n30\tJackson Short\t40');
		expect(topicsWithStats(more.show, 'basketball', id(more, 'Jackson Short'))).toEqual(['scoring', 'rebounds']);
		expect(run(more, 0, { type: 'clearStats' }).show.stats).toEqual({});
	});
});

describe('stats from outside', () => {
	const row = { num: '30', name: 'J. Short', values: { pts: 87 } };
	it('takes good rows and refuses bad ones', () => {
		expect(parseAction({ type: 'saveStats', sport: 'basketball', rows: [row] })).toEqual({ type: 'saveStats', sport: 'basketball', rows: [row] });
		for (const bad of [[], [{ ...row, num: 'x' }], [{ ...row, name: '' }], [{ ...row, values: { nope: 1 } }], [{ ...row, values: { pts: '9' } }], 'x'])
			expect(parseAction({ type: 'saveStats', sport: 'basketball', rows: bad })).toBeNull();
		expect(parseAction({ type: 'saveStats', sport: 'football', rows: [row] })).toBeNull();
		expect(parseAction({ type: 'showStat', form: 'full', player: 'a', topic: 'scoring' })).toBeNull();
	});
});
