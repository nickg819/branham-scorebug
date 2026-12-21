import { describe, expect, it } from 'vitest';
import { accentText } from '../../src/shared/contrast';

describe('accentText', () => {
	it('keeps an accent that reads on the plate', () => {
		expect(accentText({ accent: '#fec64f', color: '#a9152b' })).toBe('#fec64f');
	});
	it('uses white for a dark accent, such as Overfelt navy on red', () => {
		expect(accentText({ accent: '#003048', color: '#b01018' })).toBe('#ffffff');
	});
	it('uses white for an accent lighter than the plate but under 3:1', () => {
		expect(accentText({ accent: '#2060c0', color: '#b01018' })).toBe('#ffffff');
	});
});
