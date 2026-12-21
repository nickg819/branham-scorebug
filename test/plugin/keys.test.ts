import { describe, expect, it } from 'vitest';
import { BRANHAM, NFHS } from '../../src/shared/constants';
import { freshGame } from '../../src/shared/rules';
import type { BasketballState, TeamInfo } from '../../src/shared/types';
import { actionFor, keySpecFor, renderKeySvg } from '../../src/plugin/keys';

const AWAY: TeamInfo = { name: 'VISITORS', short: 'VIS', color: '#802020', dark: '#400', accent: '#fff', logo: null };
const game = (): BasketballState => freshGame(NFHS, { home: BRANHAM, away: AWAY }, 'b');

describe('keySpecFor', () => {
	it('score key shows team color, short, score and delta', () => {
		const s = game();
		s.scores.home.score = 52;
		const k = keySpecFor('score', { team: 'home', delta: 2 }, s, 0);
		expect(k).toMatchObject({ bg: '#151d41', top: 'BRH', main: '52', bottom: '+2' });
	});

	it('score key with a negative delta shows the minus', () => {
		expect(keySpecFor('score', { team: 'away', delta: -1 }, game(), 0).bottom).toBe('-1');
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
		expect(keySpecFor('timeout', { team: 'home', kind: '60' }, s, 0)).toMatchObject({ top: 'BRH 60s', main: '2' });
		expect(keySpecFor('timeout', { team: 'away', kind: '30' }, s, 0)).toMatchObject({ top: 'VIS 30s', main: '2' });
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
		expect(keySpecFor('period', {}, s, 0).main).toBe('OT');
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
		expect(keySpecFor('note', {}, game(), 0)).toMatchObject({ main: 'NOTE', bg: '#1b1c20' });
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
	});
});

describe('font size', () => {
	it('keeps main text inside the key', async () => {
		const { mainSize } = await import('../../src/plugin/keys');
		for (const t of ['HIDDEN', 'SENIOR NIGHT', '59.9', '52']) expect(mainSize(t) * 0.62 * t.length).toBeLessThanOrEqual(128);
	});

	it('fits top and bottom labels, 26 at most', async () => {
		const { labelSize } = await import('../../src/plugin/keys');
		for (const t of ['PIONEERS FOUL', 'WILDCAT 60s', 'MUSTANGS FOUL', 'COUGARS FOUL1', 'STOPPED', '+1']) {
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
