import { describe, expect, it } from 'vitest';
import { checkClock, checkInt } from '../../src/web/control/validate';

describe('checkInt', () => {
	it('accepts in range', () => expect(checkInt(' 12 ', 0, 999)).toEqual({ ok: true, value: 12 }));
	it('rejects out of range and junk', () => {
		expect(checkInt('1000', 0, 999).ok).toBe(false);
		expect(checkInt('-1', 0, 999).ok).toBe(false);
		expect(checkInt('2.5', 0, 999).ok).toBe(false);
		expect(checkInt('', 0, 999).ok).toBe(false);
	});
});

describe('checkClock', () => {
	it('parses M:SS and seconds', () => {
		expect(checkClock('5:30')).toEqual({ ok: true, value: 330000 });
		expect(checkClock('45.5')).toEqual({ ok: true, value: 45500 });
	});
	it('rejects junk and over 60 minutes', () => {
		expect(checkClock('abc').ok).toBe(false);
		expect(checkClock('61:00').ok).toBe(false);
	});
});
