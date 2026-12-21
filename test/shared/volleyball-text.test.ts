import { describe, it, expect } from 'vitest';
import { VB_NFHS } from '../../src/shared/volleyball/constants';
import { callText, cardText, matchWonText, setStartText, setWonText, subText, timeoutText } from '../../src/shared/volleyball/text';

describe('volleyball strip text', () => {
	it('names a call', () => {
		expect(callText('kill', 'WILLOW GLEN')).toBe('KILL \u00b7 WILLOW GLEN');
		expect(callText('ace', '8 J. SMITH')).toBe('ACE \u00b7 8 J. SMITH');
		expect(callText('block', 'x')).toBe('BLOCK \u00b7 X');
	});
	it('names a card and the point it gives', () => {
		expect(cardText('red', 'WILLOW GLEN COACH', 'BRANHAM')).toBe('RED CARD \u00b7 WILLOW GLEN COACH \u00b7 POINT BRANHAM');
		expect(cardText('yellow', '8 J. SMITH', null)).toBe('YELLOW CARD \u00b7 8 J. SMITH');
		expect(cardText('delayW', 'A', null)).toBe('DELAY WARNING \u00b7 A');
	});
	it('reports a won set and match', () => {
		expect(setWonText('BRANHAM', 3, '25-21')).toBe('BRANHAM WINS SET 3 \u00b7 25-21');
		expect(matchWonText('BRANHAM', '3-1')).toBe('FINAL \u00b7 BRANHAM WINS 3-1');
	});
	it('reports timeouts for each design', () => {
		expect(timeoutText('WILLOW GLEN', 1, 'c')).toBe('WILLOW GLEN \u00b7 1 TIMEOUT LEFT');
		expect(timeoutText('WILLOW GLEN', 2, 'c')).toBe('WILLOW GLEN \u00b7 2 TIMEOUTS LEFT');
		expect(timeoutText('WILLOW GLEN', 0, 'c')).toBe('WILLOW GLEN \u00b7 NO TIMEOUTS LEFT');
		expect(timeoutText('WILLOW GLEN', 1, 'b')).toBe('TIMEOUT \u00b7 WILLOW GLEN \u00b7 1 LEFT');
		expect(timeoutText('WILLOW GLEN', 0, 'b')).toBe('TIMEOUT \u00b7 WILLOW GLEN \u00b7 NO LEFT');
	});
	it('counts substitutions', () => {
		expect(subText('WILLOW GLEN', 15, 18)).toBe('WILLOW GLEN \u00b7 SUB 15 OF 18');
	});
	it('announces a set', () => {
		expect(setStartText(VB_NFHS, 2, 'BRANHAM')).toBe('SET 3 \u00b7 BRANHAM SERVES');
		expect(setStartText(VB_NFHS, 4, 'BRANHAM')).toBe('DECIDING SET \u00b7 TO 15 \u00b7 BRANHAM SERVES');
	});
});
