import { describe, expect, it } from 'vitest';
import { parseAction } from '../../src/shared/actions';

const ok = (a: object) => expect(parseAction(a)).toEqual(a);
const bad = (a: unknown) => expect(parseAction(a)).toBeNull();

describe('parseAction', () => {
	it('rejects non-objects and unknown types', () => {
		[null, 5, 'x', [], {}, { type: 5 }, { type: 'nope' }].forEach(bad);
	});
	it('rejects prototype keys and tick', () => {
		['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'tick'].forEach((type) => bad({ type }));
		bad(JSON.parse('{"type":"__proto__"}'));
	});
	it('accepts valid actions', () => {
		ok({ type: 'score', team: 'home', delta: 2 });
		ok({ type: 'setScore', team: 'away', value: 999 });
		ok({ type: 'foul', team: 'home', delta: -1 });
		ok({ type: 'setFouls', team: 'home', value: 0 });
		ok({ type: 'bonus', team: 'away', mode: 'auto' });
		ok({ type: 'useTimeout', team: 'home', kind: '30' });
		ok({ type: 'giveTimeout', team: 'home', kind: '60' });
		ok({ type: 'period', step: -1 });
		ok({ type: 'design', value: 'c' });
		ok({ type: 'visible' });
		ok({ type: 'visible', value: false });
		ok({ type: 'note', text: 'Hi', team: 'none' });
		ok({ type: 'setting', key: 'periodMin', value: 6 });
		ok({ type: 'setting', key: 'foulReset', value: 'half' });
		ok({ type: 'startSport', sport: 'baseball' });
		expect(parseAction({ type: 'startSport', sport: 'curling' })).toBeNull();
		['doubleFoul', 'resetFouls', 'clockToggle', 'replay', 'hideNote', 'nfhs', 'resetGame', 'loadPack', 'dismissPack'].forEach((type) => ok({ type }));
	});
	it('strips unknown fields', () => {
		expect(parseAction({ type: 'replay', extra: 1 })).toEqual({ type: 'replay' });
	});
	it('checks team, kind, mode, design, step', () => {
		bad({ type: 'score', team: 'x', delta: 1 });
		bad({ type: 'score', delta: 1 });
		bad({ type: 'useTimeout', team: 'home', kind: '45' });
		bad({ type: 'bonus', team: 'home', mode: 'maybe' });
		bad({ type: 'design', value: 'z' });
		bad({ type: 'period', step: 2 });
		bad({ type: 'visible', value: 'yes' });
	});
	it('bounds numbers', () => {
		bad({ type: 'score', team: 'home', delta: 11 });
		bad({ type: 'score', team: 'home', delta: 1.5 });
		bad({ type: 'score', team: 'home', delta: Number.NaN });
		bad({ type: 'score', team: 'home', delta: '1' });
		bad({ type: 'setScore', team: 'home', value: 1000 });
		bad({ type: 'setScore', team: 'home', value: -1 });
		bad({ type: 'setFouls', team: 'home', value: 1000 });
		ok({ type: 'clockSet', ms: 3_600_000 });
		bad({ type: 'clockSet', ms: 3_600_001 });
		bad({ type: 'clockSet', ms: -1 });
		ok({ type: 'clockNudge', ms: -600_000 });
		bad({ type: 'clockNudge', ms: 600_001 });
		bad({ type: 'clockNudge', ms: Infinity });
	});
	it('validates settings keys and ranges', () => {
		bad({ type: 'setting', key: '__proto__', value: 1 });
		bad({ type: 'setting', key: 'toString', value: 1 });
		bad({ type: 'setting', key: 'nope', value: 1 });
		bad({ type: 'setting', key: 'periods', value: 9 });
		bad({ type: 'setting', key: 'periods', value: 0 });
		bad({ type: 'setting', key: 'to60', value: 10 });
		bad({ type: 'setting', key: 'otTimeouts', value: 4 });
		bad({ type: 'setting', key: 'bonusAt', value: 0 });
		bad({ type: 'setting', key: 'foulReset', value: 'never' });
		bad({ type: 'setting', key: 'periods', value: '4' });
	});
	it('validates notes', () => {
		ok({ type: 'note', text: 'x'.repeat(40), team: 'home' });
		bad({ type: 'note', text: 'x'.repeat(41), team: 'home' });
		bad({ type: 'note', text: 5, team: 'home' });
		bad({ type: 'note', text: 'a', team: 'both' });
	});
});

describe('parseAction soccer', () => {
	it('round-trips valid soccer actions', () => {
		[
			{ type: 'goal', team: 'home', player: '8 J. Smith' }, { type: 'goal', team: 'away', player: '' },
			{ type: 'card', team: 'home', kind: 'second', player: 'X', coach: true }, { type: 'uncard', team: 'away', kind: 'red' },
			{ type: 'pk', team: 'home', result: 'make' }, { type: 'pkUndo', team: 'away' }, { type: 'setPeriod', id: 'OTB3' },
			{ type: 'final' }, { type: 'player', team: 'home', player: 'A B ' },
			{ type: 'soccerSetting', key: 'halfMin', value: 30 }, { type: 'soccerSetting', key: 'gameType', value: 'playoff' },
		].forEach(ok);
	});
	it('trims goal and card players but keeps a typed pending name', () => {
		expect(parseAction({ type: 'goal', team: 'home', player: '  Ann ' })).toEqual({ type: 'goal', team: 'home', player: 'Ann' });
		expect(parseAction({ type: 'card', team: 'home', kind: 'red', player: ' B ', coach: false })).toMatchObject({ player: 'B' });
		expect(parseAction({ type: 'player', team: 'home', player: ' C ' })).toEqual({ type: 'player', team: 'home', player: ' C ' });
	});
	it('accepts 22 characters and rejects 23', () => {
		ok({ type: 'player', team: 'home', player: 'x'.repeat(22) });
		['goal', 'player'].forEach((type) => bad({ type, team: 'home', player: 'x'.repeat(23) }));
		bad({ type: 'card', team: 'home', kind: 'red', player: 'x'.repeat(23), coach: false });
	});
	it('rejects bad fields', () => {
		bad({ type: 'card', team: 'home', kind: 'red', player: '', coach: 'yes' });
		bad({ type: 'card', team: 'home', kind: 'blue', player: '', coach: false });
		bad({ type: 'goal', team: 'x', player: '' });
		bad({ type: 'goal', team: 'home' });
		bad({ type: 'uncard', team: 'home', kind: 'second' });
		bad({ type: 'pk', team: 'home', result: 'save' });
		bad({ type: 'setPeriod', id: 'OT9' });
		bad({ type: 'setPeriod', id: 'OT1x' });
		bad({ type: 'soccerSetting', key: 'halfMin', value: 60 });
		bad({ type: 'soccerSetting', key: 'gameType', value: 'friendly' });
		bad({ type: 'soccerSetting', key: 'bogus', value: 1 });
	});
});
