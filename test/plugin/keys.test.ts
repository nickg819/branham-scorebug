import { describe, expect, it } from 'vitest';
import { BRANHAM, NFHS, SOCCER_NFHS } from '../../src/shared/constants';
import { freshGame } from '../../src/shared/rules';
import { freshSoccerGame } from '../../src/shared/soccer/rules';
import type { BasketballState, SoccerState, TeamInfo } from '../../src/shared/types';
import { IDLE_GAME } from '../../src/shared/idle';
import { actionFor, keySpecFor, renderKeySvg, type KeyKind, type KeySettings } from '../../src/plugin/keys';

const AWAY: TeamInfo = { name: 'VISITORS', short: 'VIS', color: '#802020', dark: '#400', accent: '#fff', logo: null };
const game = (): BasketballState => freshGame(NFHS, { home: BRANHAM, away: AWAY }, 'b');

describe('keySpecFor', () => {
	it('score key shows team color, short, score and delta', () => {
		const s = game();
		s.scores.home.score = 52;
		const k = keySpecFor('score', { team: 'home', delta: 2 }, s, 0);
		expect(k).toMatchObject({ bg: '#151d41', top: 'BHS', main: '+2', bottom: '52' });
	});

	it('score key with a negative delta shows the minus', () => {
		expect(keySpecFor('score', { team: 'away', delta: -1 }, game(), 0).main).toBe('-1');
	});

	it('foul key highlights at bonusAt', () => {
		const s = game();
		s.scores.home.fouls = 5;
		expect(keySpecFor('foul', { team: 'home', delta: 1 }, s, 0).highlight).toBe('#f5c518');
		s.scores.home.fouls = 4;
		expect(keySpecFor('foul', { team: 'home', delta: 1 }, s, 0).highlight).toBeUndefined();
	});

	it('timeout key shows kind and count left', () => {
		const s = game();
		s.scores.home.to60 = 2;
		expect(keySpecFor('timeout', { team: 'home', kind: '60' }, s, 0)).toMatchObject({ top: 'BHS', main: '60s TO', bottom: '2' });
		expect(keySpecFor('timeout', { team: 'away', kind: '30' }, s, 0)).toMatchObject({ top: 'VIS', main: '30s TO', bottom: '2' });
	});

	it('clock key shows time and run color', () => {
		const s = game();
		s.clock = { remainingMs: 272000, runningSince: null };
		expect(keySpecFor('clock', {}, s, 0)).toMatchObject({ main: '4:32', bg: '#7a1f1f' });
		s.clock = { remainingMs: 272000, runningSince: 1000 };
		expect(keySpecFor('clock', {}, s, 1000)).toMatchObject({ main: '4:32', bg: '#1f7a3a' });
		expect(keySpecFor('clock', {}, s, 3000).main).toBe('4:30');
	});

	it('period key shows the label', () => {
		const s = game();
		s.period = 5;
		expect(keySpecFor('period', {}, s, 0)).toMatchObject({ main: 'NEXT', bottom: 'OT' });
	});

	it('visibility key shows LIVE or HIDDEN', () => {
		const s = game();
		expect(keySpecFor('visibility', {}, s, 0).main).toBe('LIVE');
		s.visible = false;
		expect(keySpecFor('visibility', {}, s, 0).main).toBe('HIDDEN');
	});

	it('note key clips text and uses the team color', () => {
		const k = keySpecFor('note', { text: 'SENIOR NIGHT CELEBRATION', noteTeam: 'home' }, game(), 0);
		expect(k.main).toBe('SENIOR NIGHT');
		expect(k.bg).toBe('#151d41');
		expect(keySpecFor('note', {}, game(), 0)).toMatchObject({ main: 'NONE', bottom: 'SAVED', bg: '#1b1c20' });
	});

	it('a blank note key shows and hides the note saved in the control panel', () => {
		const s = game();
		s.note = { text: 'SENIOR NIGHT', team: 'home', until: null };
		expect(keySpecFor('note', {}, s, 0)).toMatchObject({ main: 'SENIOR NIGHT', bottom: 'SHOW', bg: '#151d41' });
		expect(actionFor('note', { text: '' }, 'basketball', s)).toEqual({ type: 'note', text: 'SENIOR NIGHT', team: 'home' });
		s.note = { ...s.note, until: 5000 };
		expect(keySpecFor('note', {}, s, 0).bottom).toBe('HIDE');
		expect(actionFor('note', {}, 'basketball', s)).toEqual({ type: 'hideNote' });
	});

	it('a blank note key does nothing with no note saved', () => {
		expect(actionFor('note', {}, 'basketball', game())).toBeNull();
	});

	it('double foul key is fixed', () => {
		expect(keySpecFor('doubleFoul', {}, game(), 0)).toMatchObject({ top: 'DOUBLE', main: 'FOUL', bg: '#1b1c20' });
	});

	it('a key with no team set shows a placeholder, not a crash', () => {
		expect(keySpecFor('score', {}, game(), 0).main).toBe('?');
	});
});

describe('renderKeySvg', () => {
	const spec = { bg: '#000000', fg: '#ffffff', top: 'A<B', main: '1' };

	it('returns an svg data uri', () => {
		expect(renderKeySvg(spec).startsWith('data:image/svg+xml,')).toBe(true);
	});

	it('escapes markup in text', () => {
		const svg = decodeURIComponent(renderKeySvg(spec).slice('data:image/svg+xml,'.length));
		expect(svg).toContain('A&lt;B');
		expect(svg).not.toContain('A<B');
		expect(svg).toContain('width="144"');
	});
});

describe('actionFor', () => {
	it('builds validated actions', () => {
		expect(actionFor('score', { team: 'away', delta: 3 })).toEqual({ type: 'score', team: 'away', delta: 3 });
		expect(actionFor('foul', { team: 'home', delta: -1 })).toEqual({ type: 'foul', team: 'home', delta: -1 });
		expect(actionFor('timeout', { team: 'home', kind: '30' })).toEqual({ type: 'useTimeout', team: 'home', kind: '30' });
		expect(actionFor('clock', {})).toEqual({ type: 'clockToggle' });
		expect(actionFor('period', {})).toEqual({ type: 'period', step: 1 });
		expect(actionFor('visibility', {})).toEqual({ type: 'visible' });
		expect(actionFor('doubleFoul', {})).toEqual({ type: 'doubleFoul' });
	});

	it('builds a note action', () => {
		expect(actionFor('note', { text: 'SENIOR NIGHT', noteTeam: 'home' })).toEqual({ type: 'note', text: 'SENIOR NIGHT', team: 'home' });
		expect(actionFor('note', { text: 'HI' })).toEqual({ type: 'note', text: 'HI', team: 'none' });
	});

	it('returns null for incomplete or invalid settings', () => {
		expect(actionFor('score', {})).toBeNull();
		expect(actionFor('score', { team: 'home' })).toBeNull();
		expect(actionFor('timeout', { team: 'home' })).toBeNull();
		expect(actionFor('note', { text: '  ' })).toBeNull();
		expect(actionFor('score', { team: 'home', delta: 99 })).toBeNull();
	});

	it('accepts numeric strings from the inspector', () => {
		expect(actionFor('score', { team: 'home', delta: '2' })).toEqual({ type: 'score', team: 'home', delta: 2 });
		expect(actionFor('score', { team: 'away', delta: '-2' })).toEqual({ type: 'score', team: 'away', delta: -2 });
	});
});

describe('font size', () => {
	it('keeps main text inside the key', async () => {
		const { mainSize } = await import('../../src/plugin/keys');
		// widths of Arial Bold, in ems
		for (const [t, em] of [['HIDDEN', 3.89], ['HORN', 2.94], ['WALK', 3], ['59.9', 1.95], ['52', 1.11]] as const) {
			expect(mainSize(t) * em).toBeLessThanOrEqual(128);
		}
	});

	it('fits top and bottom labels, 26 at most', async () => {
		const { labelSize } = await import('../../src/plugin/keys');
		for (const t of ['PIONEERS FOUL', 'WILDCAT TO', 'MUSTANGS FOUL', 'COUGARS FOUL1', 'STOPPED', '+1']) {
			expect(labelSize(t) * 0.62 * t.length).toBeLessThanOrEqual(128);
			expect(labelSize(t)).toBeLessThanOrEqual(26);
		}
		expect(labelSize('CLOCK')).toBe(26);
	});

	it('draws long labels smaller than 26', () => {
		const svg = decodeURIComponent(renderKeySvg({ bg: '#000000', fg: '#ffffff', top: 'PIONEERS FOUL', main: '3', bottom: 'RUNNING' }));
		expect(svg).toMatch(/font-size="1\d"[^>]*>PIONEERS FOUL</);
	});
});

const WG: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#a9152b', dark: '#55000f', accent: '#fec64f', logo: null };
const soccer = (rules = SOCCER_NFHS): SoccerState => freshSoccerGame(rules, { home: BRANHAM, away: WG }, 'b');
const playoff = (): SoccerState => soccer({ ...SOCCER_NFHS, gameType: 'playoff' });

describe('soccer key faces', () => {
	it('score shows team, score and the amount', () => {
		const s = soccer();
		s.scores.home.score = 2;
		expect(keySpecFor('score', { team: 'home', delta: 1 }, s, 0)).toMatchObject({ bg: '#151d41', top: 'BHS', main: '+1', bottom: '2' });
		expect(keySpecFor('score', { team: 'home', delta: 2 }, s, 0)).toMatchObject({ top: 'SCORE', main: '?', bottom: 'USE +1/-1' });
	});

	it('card shows the count framed in the card color', () => {
		const s = soccer();
		s.scores.away.yellows = 1;
		s.scores.away.reds = 1;
		expect(keySpecFor('card', { team: 'away', cardKind: 'yellow' }, s, 0)).toMatchObject({ top: 'WG CARD', main: 'YELLOW', bottom: '1', highlight: '#f7d117' });
		expect(keySpecFor('card', { team: 'away', cardKind: 'red' }, s, 0)).toMatchObject({ main: 'RED', bottom: '1', highlight: '#e0262f' });
	});

	it('pk shows made/taken, the result and lights when up', () => {
		const s = playoff();
		s.period = 'PK';
		s.pkFirst = 'home';
		s.scores.home.pk = ['make', 'make', 'miss', 'make'];
		s.scores.away.pk = ['make', 'miss', 'miss', 'make'];
		expect(keySpecFor('pk', { team: 'home', pkResult: 'make' }, s, 0)).toMatchObject({ top: 'BHS PK', main: 'MAKE', bottom: '3/4', highlight: '#ffffff' });
		expect(keySpecFor('pk', { team: 'away', pkResult: 'miss' }, s, 0).highlight).toBeUndefined();
		expect(keySpecFor('pk', { team: 'away', pkResult: 'undo' }, s, 0).main).toBe('UNDO');
	});

	it('pk in a regular-season game says NO PKs', () => {
		expect(keySpecFor('pk', { team: 'home', pkResult: 'make' }, soccer(), 0)).toMatchObject({ top: 'NO PKs', main: '-' });
	});

	it('clock shows the label in a break and the time while running', () => {
		const s = soccer();
		s.period = 'ER';
		expect(keySpecFor('clock', {}, s, 0).main).toBe('END OF REG');
		const r = soccer();
		r.clock = { remainingMs: 23 * 60000 + 41000, runningSince: 5000 };
		expect(keySpecFor('clock', {}, r, 5000)).toMatchObject({ main: '23:41', bg: '#1f7a3a' });
	});

	it('period, final and clock adjust', () => {
		const s = soccer();
		s.period = 'OT1';
		expect(keySpecFor('period', {}, s, 0)).toMatchObject({ main: 'NEXT', bottom: 'OT 1' });
		expect(keySpecFor('final', {}, s, 0)).toMatchObject({ top: 'END GAME', main: 'FINAL' });
		expect(keySpecFor('clockAdjust', { seconds: 60 }, s, 0).main).toBe('+1m');
		expect(keySpecFor('clockAdjust', { seconds: '-1' }, s, 0).main).toBe('-1s');
		expect(keySpecFor('clockAdjust', { seconds: '-60' }, game(), 0).main).toBe('-1m');
	});

	it('clock adjust shows the period label outside timed periods', () => {
		const s = playoff();
		for (const [period, bottom] of [['ER', 'END OF REG'], ['OTB2', 'OT BREAK'], ['PK', 'PKs'], ['FT', 'FINAL']]) {
			s.period = period;
			expect(keySpecFor('clockAdjust', { seconds: 60 }, s, 0)).toMatchObject({ top: 'CLOCK', main: '+1m', bottom });
		}
		expect(keySpecFor('clockAdjust', { seconds: 60 }, soccer(), 0).bottom).toBe('40:00');
	});

	it('off-sport keys draw the dimmed face with the other sport name', () => {
		for (const k of ['foul', 'timeout', 'doubleFoul'] as const) {
			expect(keySpecFor(k, { team: 'home' }, soccer(), 0)).toMatchObject({ top: 'BASKETBALL', main: '-', bg: '#2a2b30', fg: '#8d8f9c' });
			expect(actionFor(k, { team: 'home', delta: 1, kind: '60' }, 'soccer')).toBeNull();
		}
		for (const k of ['card', 'pk', 'final'] as const) {
			expect(keySpecFor(k, { team: 'home', cardKind: 'red', pkResult: 'make' }, game(), 0)).toMatchObject({ top: 'SOCCER', main: '-' });
			expect(actionFor(k, { team: 'home', cardKind: 'red', pkResult: 'make' })).toBeNull();
		}
	});
});

describe('soccer actionFor', () => {
	it('builds goal, card, pk and clock actions', () => {
		expect(actionFor('score', { team: 'home', delta: 1 }, 'soccer')).toEqual({ type: 'goal', team: 'home', player: '' });
		expect(actionFor('score', { team: 'home', delta: -1 }, 'soccer')).toEqual({ type: 'score', team: 'home', delta: -1 });
		expect(actionFor('score', { team: 'home', delta: 2 }, 'soccer')).toBeNull();
		expect(actionFor('card', { team: 'away', cardKind: 'second' }, 'soccer')).toEqual({ type: 'card', team: 'away', kind: 'second', player: '', coach: false });
		expect(actionFor('card', { team: 'away' }, 'soccer')).toBeNull();
		expect(actionFor('pk', { team: 'away', pkResult: 'undo' }, 'soccer')).toEqual({ type: 'pkUndo', team: 'away' });
		expect(actionFor('pk', { team: 'away', pkResult: 'miss' }, 'soccer')).toEqual({ type: 'pk', team: 'away', result: 'miss' });
		expect(actionFor('final', {}, 'soccer')).toEqual({ type: 'final' });
		expect(actionFor('clockAdjust', { seconds: '-60' })).toEqual({ type: 'clockNudge', ms: -60000 });
		expect(actionFor('clockAdjust', { seconds: '-60' }, 'soccer')).toEqual({ type: 'clockNudge', ms: -60000 });
		expect(actionFor('clockAdjust', {})).toBeNull();
	});
});

describe('the action is the largest text', () => {
	const steps: Array<[KeyKind, KeySettings, string]> = [
		['score', { team: 'home', delta: 1 }, '+1'], ['score', { team: 'away', delta: -1 }, '-1'], ['clockAdjust', { seconds: 60 }, '+1m'],
		['clockAdjust', { seconds: -1 }, '-1s'], ['period', {}, 'NEXT'], ['foul', { team: 'home', delta: 1 }, '+1'],
		['setsWon', { team: 'home', step: 1 }, '+1'], ['setNumber', { step: -1 }, '-1'], ['countFix', { fix: 'out+1' }, '+1'],
		['pitcher', { team: 'home', pitches: '-1' }, '-1'], ['downs', { downs: '10' }, '+10'], ['downs', { downs: 'togo-1' }, '-1'],
	];
	it('in every sport that has the key', () => {
		for (const sport of ['basketball', 'soccer', 'volleyball', 'baseball', 'football'] as const) {
			for (const [kind, set, main] of steps) {
				const f = keySpecFor(kind, set, IDLE_GAME[sport]({ home: BRANHAM, away: WG }), 0);
				if (f.main !== '-' && !(sport === 'volleyball' && kind === 'period')) expect([sport, kind, f.main]).toEqual([sport, kind, main]);
			}
		}
	});
});
