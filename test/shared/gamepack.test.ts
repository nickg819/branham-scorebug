import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseGamePack, packToGame, DEFAULT_PACK, PACK_FOLDER } from '../../src/shared/gamepack';
import { NFHS } from '../../src/shared/constants';
import type { GamePack } from '../../src/shared/types';

type Loose = Record<string, unknown>;
const clone = (): GamePack => structuredClone(DEFAULT_PACK);
// deliberately-invalid values are written through this untyped view
const loose = (p: GamePack): Loose => p as unknown as Loose;

function setPath(obj: Loose, path: string, value: unknown): void {
	const keys = path.split('.');
	const last = keys.pop() as string;
	const target = keys.reduce<Loose>((o, k) => o[k] as Loose, obj);
	if (value === undefined) delete target[last];
	else target[last] = value;
}

function errorsFor(path: string, value: unknown): string[] {
	const p = clone();
	setPath(loose(p), path, value);
	const r = parseGamePack(p);
	if (r.ok) throw new Error('expected failure');
	return r.errors;
}

describe('game pack', () => {
	it('pins the folder name and default pack', () => {
		expect(PACK_FOLDER).toBe('Branham Scorebug Game');
		expect(DEFAULT_PACK.title).toBe('Branham vs Visitors');
		expect(DEFAULT_PACK.design).toBe('c');
		expect(DEFAULT_PACK.teams.away.logo).toBeNull();
	});

	it('parses the default pack', () => {
		const r = parseGamePack(clone());
		expect(r).toEqual({ ok: true, pack: DEFAULT_PACK });
	});

	it('static default game.json equals DEFAULT_PACK', () => {
		const file = readFileSync('com.branham.scorebug.sdPlugin/static/default/game.json', 'utf8');
		expect(JSON.parse(file)).toEqual(DEFAULT_PACK);
	});

	it('fills NFHS when rules are missing and fills partial rules', () => {
		const p = clone();
		delete (p as Partial<GamePack>).rules;
		const r = parseGamePack(p);
		expect(r.ok && r.pack.rules).toEqual(NFHS);
		setPath(loose(p), 'rules', { periods: 2, foulReset: 'half' });
		const r2 = parseGamePack(p);
		expect(r2.ok && r2.pack.rules).toEqual({ ...NFHS, periods: 2, foulReset: 'half' });
	});

	it('normalizes colors and trims names', () => {
		const p = clone();
		p.teams.away.color = '#AABBCC';
		p.teams.away.name = '  EAGLES ';
		const r = parseGamePack(p);
		expect(r.ok && r.pack.teams.away.color).toBe('#aabbcc');
		expect(r.ok && r.pack.teams.away.name).toBe('EAGLES');
	});

	it('rejects bad fields with specific messages', () => {
		expect(errorsFor('teams.away.color', 'red')).toContain('teams.away.color must be #rrggbb');
		expect(errorsFor('teams.home.name', '')).toContain('teams.home.name is required');
		expect(errorsFor('teams.away.name', 'x'.repeat(31))).toContain('teams.away.name is 30 characters at most');
		expect(errorsFor('teams.away.short', 'TOOLONG')).toContain('teams.away.short is 6 characters at most');
		expect(errorsFor('rules', { periods: 9 })).toContain('rules.periods must be 1-8');
		expect(errorsFor('design', 'z')).toContain('design must be b or c');
		expect(errorsFor('version', 2)).toContain('version must be 1');
		expect(errorsFor('teams.home.logo', 'x.png')).toContain('teams.home.logo must be logos/home.png, logos/away.png or null');
	});

	it('rejects other bad fields', () => {
		expect(errorsFor('sport', 'hockey')).toContain('sport must be basketball');
		expect(errorsFor('title', '')).toContain('title is required');
		expect(errorsFor('rules', { foulReset: 'game' })).toContain('rules.foulReset must be quarter or half');
		expect(errorsFor('teams.home.short', undefined)).toContain('teams.home.short is required');
	});

	it('collects all errors and rejects non-objects', () => {
		const p = clone();
		const l = loose(p);
		setPath(l, 'version', 2);
		setPath(l, 'design', 'z');
		setPath(l, 'teams.away.color', 'red');
		const r = parseGamePack(p);
		expect(!r.ok && r.errors.length).toBe(3);
		expect(parseGamePack(null).ok).toBe(false);
		expect(parseGamePack('x').ok).toBe(false);
	});

	it('packToGame builds a fresh game with hub logo paths', () => {
		const pack = parseGamePack(clone());
		if (!pack.ok) throw new Error('bad');
		const g = packToGame(pack.pack);
		expect(g.teams.home.logo).toBe('/logos/home.png');
		expect(g.teams.away.logo).toBeNull();
		expect(g.teams.away.name).toBe('VISITORS');
		expect(g.rules).toEqual(NFHS);
		expect(g.scores.home.score).toBe(0);
		expect(g.design).toBe('c');
		expect(pack.pack.teams.home.logo).toBe('logos/home.png');
		expect(g.rules).not.toBe(pack.pack.rules);
	});

	it('packToGame honors the named logo file, even cross-assigned', () => {
		const p = clone();
		p.teams.away.logo = 'logos/away.png';
		p.teams.home.logo = 'logos/away.png';
		const r = parseGamePack(p);
		if (!r.ok) throw new Error('bad');
		const g = packToGame(r.pack);
		expect(g.teams.away.logo).toBe('/logos/away.png');
		expect(g.teams.home.logo).toBe('/logos/away.png');
	});
});
