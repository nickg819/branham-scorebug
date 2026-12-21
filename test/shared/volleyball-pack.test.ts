import { describe, it, expect } from 'vitest';
import { DEFAULT_PACK, packToGame, parseGamePack } from '../../src/shared/gamepack';
import { VB_NFHS } from '../../src/shared/volleyball/constants';
import { isDeciding } from '../../src/shared/volleyball/rules';
import type { VolleyballPack, VolleyballState } from '../../src/shared/volleyball/types';

type Loose = Record<string, unknown>;

const pack = (rules?: Loose): Loose => ({
	version: 2, sport: 'volleyball', design: 'c', title: 'Branham volleyball',
	...(rules ? { rules } : {}),
	teams: { home: DEFAULT_PACK.teams.home, away: { ...DEFAULT_PACK.teams.away, name: 'WILLOW GLEN', short: 'WG' } },
});

const errorsOf = (raw: Loose): string[] => {
	const r = parseGamePack(raw);
	if (r.ok) throw new Error('expected failure');
	return r.errors;
};

const parsed = (raw: Loose): VolleyballPack => {
	const r = parseGamePack(raw);
	if (!r.ok || r.pack.sport !== 'volleyball') throw new Error('expected a volleyball pack');
	return r.pack;
};

describe('volleyball game pack', () => {
	it('takes NFHS rules when the pack has none', () => {
		const p = parsed(pack());
		expect(p.rules).toEqual(VB_NFHS);
		expect(p.rules).not.toBe(VB_NFHS);
		expect(p.teams.away.name).toBe('WILLOW GLEN');
	});
	it('fills the rules a pack leaves out', () => {
		expect(parsed(pack({ setPts: 21, winBy: 1 })).rules).toEqual({ ...VB_NFHS, setPts: 21, winBy: 1 });
	});
	it('a best-of-3 pack loads a game with the deciding set second to last', () => {
		const game = packToGame(parsed(pack({ bestOf: 3 }))) as VolleyballState;
		expect(game.sport).toBe('volleyball');
		expect(game.rules.bestOf).toBe(3);
		expect(isDeciding(game.rules, 2)).toBe(true);
		expect(isDeciding(game.rules, 1)).toBe(false);
		expect(game.sets).toHaveLength(1);
	});
	it('gives each game its own rules object', () => {
		const p = parsed(pack());
		expect((packToGame(p) as VolleyballState).rules).not.toBe(p.rules);
	});
	it('keeps the hub logo path', () => {
		expect(packToGame(parsed(pack())).teams.home.logo).toBe('/logos/home.png');
	});
});

describe('volleyball pack errors', () => {
	it.each<[string, Loose, string]>([
		['version 1', { ...pack(), version: 1 }, 'version must be 2'],
		['bestOf 4', pack({ bestOf: 4 }), 'rules.bestOf must be 3 or 5'],
		['winBy 3', pack({ winBy: 3 }), 'rules.winBy must be 1 or 2'],
		['setPts 60', pack({ setPts: 60 }), 'rules.setPts must be 5-50'],
		['toSec 10', pack({ toSec: 10 }), 'rules.toSec must be 15-120'],
		['decPts 4', pack({ decPts: 4 }), 'rules.decPts must be 5-50'],
		['rules not an object', { ...pack(), rules: 5 }, 'rules must be an object'],
	])('rejects %s', (_name, raw, message) => {
		expect(errorsOf(raw)).toContain(message);
	});
	it('still checks the header and teams', () => {
		expect(errorsOf({ ...pack(), design: 'x', title: '' })).toEqual(['design must be b or c', 'title is required']);
		expect(errorsOf({ ...pack(), teams: undefined })).toContain('teams is required');
	});
	it('a basketball pack still reads as basketball', () => {
		expect(errorsOf({ ...pack(), sport: undefined })).toContain('version must be 1');
	});
});
