import { describe, expect, it } from 'vitest';
import { boxText, teamOf } from '../../src/web/control/playerbox';
import { boxText as soccerBoxText } from '../../src/web/control/soccer/view';

describe('playerBox team source', () => {
	it('takes a team or a getter and resolves a getter on every call', () => {
		let batting: 'home' | 'away' = 'away';
		expect(teamOf('home')).toBe('home');
		expect(teamOf(() => batting)).toBe('away');
		batting = 'home';
		expect(teamOf(() => batting)).toBe('home');
	});

	it('boxText lives in playerbox and soccer view re-exports it', () => {
		expect(soccerBoxText).toBe(boxText);
	});
});
