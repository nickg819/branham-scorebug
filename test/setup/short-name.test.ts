import { describe, expect, it } from 'vitest';
import { PRESETS, presetTeam } from '../../src/setup/opponents';
import { shortFromName } from '../../src/setup/short-name';

const preset = (id: string): string => presetTeam(PRESETS.find((p) => p.id === id)!).short;

describe('shortFromName', () => {
	it.each([
		['LEIGH', 'LEIGH'], ['Leigh High School', 'LEIGH'], ['SOQUEL', 'SOQUEL'], ['', ''],
		['ST. FRANCIS', 'SFHS'], ['St. Francis High School', 'SFHS'], ['WILLOW GLEN', 'WGHS'], ['DEL MAR', 'DMHS'],
		['MENLO-ATHERTON', 'MAHS'], ['PIONEER', 'PHS'], ['THE HARKER SCHOOL', 'THS'], ['SACRED HEART PREP', 'SHP'],
		['ONE TWO THREE FOUR FIVE SIX', 'OTTFFS'],
	])('%s -> %s', (name, short) => expect(shortFromName(name)).toBe(short));

	it('uses the full school name of a listed school', () => {
		expect(preset('leigh')).toBe('LEIGH');
		expect(preset('gunn')).toBe('GUNN');
		expect(preset('archbishop-mitty')).toBe('MITTY');
		expect(preset('palo-alto')).toBe('PAHS');
		expect(preset('lincoln')).toBe('ALHS');
		expect(preset('overfelt')).toBe('WCOHS');
	});
});
