import { describe, expect, it } from 'vitest';
import { parseAction } from '../../src/shared/actions';
import { arrange, parseLayout, parseLayouts, step } from '../../src/shared/layout';

const USUAL = [['away', 'note'], ['bug', 'clock'], ['home', 'reset']];

describe('parseLayout', () => {
	it('takes one list of card names per column', () => {
		expect(parseLayout(USUAL, 'wide')).toEqual(USUAL);
		expect(parseLayout([USUAL.flat()], 'dock')).toEqual([USUAL.flat()]);
		expect(parseLayout([[], USUAL.flat(), []], 'wide')).not.toBeNull();
	});
	it.each([
		['the wrong number of columns', [['away']]],
		['a card twice', [['away'], ['away'], []]],
		['something that is not a name', [['away', 3], [], []]],
		['markup', [['<b>'], [], []]],
		['no list', 'away'],
		['too many cards', [Array.from({ length: 25 }, (_, i) => `c${'-'.repeat(i % 20)}${String.fromCharCode(97 + i)}`), [], []]],
	])('refuses %s', (_, raw) => { expect(parseLayout(raw, 'wide')).toBeNull(); });
	it('drops only the damaged view from a file', () => {
		expect(parseLayouts({ wide: 'x', dock: [['bug']] })).toEqual({ dock: [['bug']] });
		expect(parseLayouts(null)).toEqual({});
	});
});

describe('arrange', () => {
	it('is the usual layout until something is moved', () => { expect(arrange(undefined, USUAL)).toEqual(USUAL); });
	it('keeps what was moved', () => {
		const moved = [['note'], ['bug', 'away', 'clock'], ['reset', 'home']];
		expect(arrange(moved, USUAL)).toEqual(moved);
	});
	it('drops a card that no longer exists and puts a new one after its usual neighbor, wherever that is', () => {
		const saved = [['gone', 'home'], ['bug'], ['away', 'reset', 'clock']];
		expect(arrange(saved, USUAL)).toEqual([['home'], ['bug'], ['away', 'note', 'reset', 'clock']]);
	});
	it('puts a new first card at the top of its usual column', () => {
		expect(arrange([['note'], ['clock', 'bug'], ['home', 'reset']], USUAL)[0]).toEqual(['away', 'note']);
	});
	it('leaves the saved and usual layouts as they were', () => {
		const saved = [[], [], []];
		arrange(saved, USUAL);
		expect(saved).toEqual([[], [], []]);
	});
});

describe('step', () => {
	it('moves a card up, down and across', () => {
		expect(step(USUAL, 'away', 'ArrowDown')[0]).toEqual(['note', 'away']);
		expect(step(USUAL, 'note', 'ArrowUp')[0]).toEqual(['note', 'away']);
		expect(step(USUAL, 'note', 'ArrowRight')).toEqual([['away'], ['bug', 'note', 'clock'], ['home', 'reset']]);
	});
	it('stops at the edges', () => {
		expect(step(USUAL, 'away', 'ArrowUp')).toBe(USUAL);
		expect(step(USUAL, 'note', 'ArrowDown')).toBe(USUAL);
		expect(step(USUAL, 'away', 'ArrowLeft')).toBe(USUAL);
		expect(step(USUAL, 'reset', 'ArrowRight')).toBe(USUAL);
	});
});

describe('the layout action', () => {
	it('names the sport, the view and the columns, or null for the usual layout', () => {
		expect(parseAction({ type: 'layout', sport: 'soccer', view: 'wide', columns: USUAL })).toEqual({ type: 'layout', sport: 'soccer', view: 'wide', columns: USUAL });
		expect(parseAction({ type: 'layout', sport: 'soccer', view: 'dock', columns: null })).toEqual({ type: 'layout', sport: 'soccer', view: 'dock', columns: null });
	});
	it.each([{ sport: 'golf' }, { view: 'phone' }, { columns: [['away']] }, { columns: undefined }])('refuses %o', (bad) => {
		expect(parseAction({ type: 'layout', sport: 'soccer', view: 'wide', columns: USUAL, ...bad })).toBeNull();
	});
});
