import { describe, it, expect } from 'vitest';
import { setVisible, toggleVisible, replay, setDesign, showNote, hideNote, expireTimed } from '../../src/shared/core';
import { freshGame } from '../../src/shared/rules';
import { BRANHAM, NFHS, NOTE_UP_MS } from '../../src/shared/constants';
import type { TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'VISITORS', short: 'VIS', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const game = () => freshGame(NFHS, { home: BRANHAM, away: AWAY }, 'b');

describe('visibility', () => {
	it('setVisible changes the value and emits exit', () => {
		const r = setVisible(game(), false);
		expect(r.state.visible).toBe(false);
		expect(r.events).toEqual([{ type: 'exit' }]);
	});
	it('setVisible to the current value is a no-op', () => {
		const s = game();
		const r = setVisible(s, s.visible);
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('toggleVisible flips, or takes an explicit value', () => {
		const s = game();
		expect(toggleVisible(s).state.visible).toBe(!s.visible);
		expect(toggleVisible(s, true).state).toBe(s);
	});
	it('replay shows the bug and emits enter', () => {
		const r = replay({ ...game(), visible: false });
		expect(r.state.visible).toBe(true);
		expect(r.events).toEqual([{ type: 'enter' }]);
	});
});

describe('design and note', () => {
	it('setDesign sets the design', () => expect(setDesign(game(), 'c').design).toBe('c'));
	it('showNote sets text, team and until', () => {
		const n = showNote(game(), 'X', 'home', 0).note;
		expect(n).toEqual({ text: 'X', team: 'home', until: NOTE_UP_MS });
	});
	it('hideNote clears until', () => {
		expect(hideNote(showNote(game(), 'X', 'home', 0)).note.until).toBeNull();
	});
	it('expireTimed clears at or after until', () => {
		const s = showNote(game(), 'X', 'home', 0);
		expect(expireTimed(s, NOTE_UP_MS).note.until).toBeNull();
	});
	it('expireTimed returns the same object when nothing expires', () => {
		const s = showNote(game(), 'X', 'home', 0);
		expect(expireTimed(s, NOTE_UP_MS - 1)).toBe(s);
		const hidden = hideNote(s);
		expect(expireTimed(hidden, 99999)).toBe(hidden);
	});
});
