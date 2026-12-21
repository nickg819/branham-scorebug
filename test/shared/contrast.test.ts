import { describe, expect, it } from 'vitest';
import { accentText } from '../../src/shared/contrast';

describe('accentText', () => {
	it('keeps an accent lighter than the plate', () => {
		expect(accentText({ accent: '#fec64f', color: '#a9152b' })).toBe('#fec64f');
	});
	it('uses white for an accent darker than the plate, such as Overfelt navy on red', () => {
		expect(accentText({ accent: '#003048', color: '#b01018' })).toBe('#ffffff');
	});
});
