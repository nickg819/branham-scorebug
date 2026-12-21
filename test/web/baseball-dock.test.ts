import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BB_DEFAULTS } from '../../src/shared/baseball/constants';
import { freshBaseball } from '../../src/shared/baseball/rules';
import type { BaseballState, BbPhase, Half } from '../../src/shared/baseball/types';
import { batMarker } from '../../src/shared/baseball/view';
import { BRANHAM } from '../../src/shared/constants';
import type { Action, TeamInfo } from '../../src/shared/types';
import { playPanel } from '../../src/web/control/baseball/play';
import { baseballTeamCard } from '../../src/web/control/baseball/teamcard';
import { document, find, type FakeEl } from './fake-dom';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };

function at(half: Half, phase: BbPhase, pending = { home: '7 KIM', away: '8 SMITH' }): BaseballState {
	const s = freshBaseball(BB_DEFAULTS, { home: BRANHAM, away: AWAY }, 'c');
	return { ...s, half, phase, outs: phase === 'break' ? 3 : 0, pending };
}

beforeAll(() => vi.stubGlobal('document', document));
afterAll(() => vi.unstubAllGlobals());

const box = (root: FakeEl): FakeEl => find(root, (e) => e.tag === 'input');
const shownTeam = (root: FakeEl): string => find(root, (e) => e.className === 'tname').textContent;

describe('the dock names the team at bat', () => {
	const cases: Array<[string, Half, BbPhase, string, string]> = [
		['top in play', 'top', 'play', 'WILLOW GLEN', '8 SMITH'],
		['bottom in play', 'bottom', 'play', 'BRANHAM', '7 KIM'],
		['MID, the home team is coming up', 'top', 'break', 'BRANHAM', '7 KIM'],
		['END, the away team is coming up', 'bottom', 'break', 'WILLOW GLEN', '8 SMITH'],
	];
	for (const [label, half, phase, team, player] of cases) {
		it(`Player box and name in ${label}`, () => {
			const posts: Action[] = [];
			const panel = playPanel((a) => posts.push(a));
			panel.update(at(half, phase));
			const root = panel.root as unknown as FakeEl;
			expect(shownTeam(root)).toBe(team);
			expect(box(root).value).toBe(player);
			box(root).value = '9 NEW';
			box(root).fire('input');
			expect(posts).toEqual([{ type: 'player', team: team === 'BRANHAM' ? 'home' : 'away', player: '9 NEW' }]);
		});
	}
});

describe('the bat marker', () => {
	it('is on the batting team in both halves and off in a break and at FINAL', () => {
		expect([batMarker(at('top', 'play'), 'away'), batMarker(at('top', 'play'), 'home')]).toEqual([true, false]);
		expect([batMarker(at('bottom', 'play'), 'away'), batMarker(at('bottom', 'play'), 'home')]).toEqual([false, true]);
		for (const half of ['top', 'bottom'] as const) {
			expect(batMarker(at(half, 'break'), 'away') || batMarker(at(half, 'break'), 'home')).toBe(false);
			expect(batMarker(at(half, 'final'), 'away') || batMarker(at(half, 'final'), 'home')).toBe(false);
		}
	});
});

describe('the Pitcher box', () => {
	it('shows the hub name again when it is left empty', () => {
		const card = baseballTeamCard('home', () => undefined);
		const s = at('top', 'play');
		card.update({ ...s, scores: { ...s.scores, home: { ...s.scores.home, pitcher: { name: '22 J. SMITH', pitches: 5 } } } });
		const input = box(card.root as unknown as FakeEl);
		expect(input.value).toBe('22 J. SMITH');
		input.value = '';
		input.fire('input');
		input.fire('blur');
		expect(input.value).toBe('22 J. SMITH');
	});

	it('keeps typed text on blur', () => {
		const card = baseballTeamCard('home', () => undefined);
		card.update(at('top', 'play'));
		const input = box(card.root as unknown as FakeEl);
		input.value = '9 B. JONES';
		input.fire('input');
		input.fire('blur');
		expect(input.value).toBe('9 B. JONES');
	});
});
