import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { copyPackIn, findPack } from '../../src/hub/packwatch';
import { DEFAULT_PACK } from '../../src/shared/gamepack';

let tmp: string;
beforeEach(async () => { tmp = await mkdtemp(path.join(os.tmpdir(), 'pw-')); });
afterEach(async () => { await rm(tmp, { recursive: true, force: true }); });

const PNG = Buffer.from('89504e470d0a1a0a', 'hex');

function packJson(over: Record<string, unknown> = {}): string {
	const away = { name: 'EAGLES', short: 'EAG', color: '#112233', dark: '#001122', accent: '#ffffff', logo: 'logos/away.png' };
	const teams = { home: DEFAULT_PACK.teams.home, away };
	return JSON.stringify({ ...DEFAULT_PACK, teams, title: 'Branham vs Eagles', ...over });
}

async function writePack(dir: string, json = packJson(), logos: string[] = ['home', 'away']): Promise<void> {
	await mkdir(path.join(dir, 'logos'), { recursive: true });
	await writeFile(path.join(dir, 'game.json'), json);
	for (const l of logos) await writeFile(path.join(dir, 'logos', `${l}.png`), PNG);
}

describe('findPack', () => {
	it('finds game.json directly in the folder', async () => {
		await writePack(tmp);
		const f = await findPack(tmp);
		expect(f?.dir).toBe(tmp);
		expect(f?.parsed.ok).toBe(true);
	});

	it('finds a pack one folder down', async () => {
		const inner = path.join(tmp, 'Branham Scorebug Game');
		await writePack(inner);
		const f = await findPack(tmp);
		expect(f?.dir).toBe(inner);
		expect(f?.parsed.ok).toBe(true);
	});

	it('ignores hidden folders when finding the only subfolder', async () => {
		await writePack(path.join(tmp, 'Game'));
		await mkdir(path.join(tmp, '__MACOSX'));
		await mkdir(path.join(tmp, '.hidden'));
		expect((await findPack(tmp))?.dir).toBe(path.join(tmp, 'Game'));
	});

	it('returns null for a missing or empty folder, or two subfolders', async () => {
		expect(await findPack(path.join(tmp, 'nope'))).toBeNull();
		expect(await findPack(tmp)).toBeNull();
		await writePack(path.join(tmp, 'a'));
		await writePack(path.join(tmp, 'b'));
		expect(await findPack(tmp)).toBeNull();
	});

	it('reports a bad color', async () => {
		const teams = { home: DEFAULT_PACK.teams.home, away: { ...DEFAULT_PACK.teams.away, color: 'red' } };
		await writePack(tmp, packJson({ teams }));
		const f = await findPack(tmp);
		expect(f?.parsed.ok).toBe(false);
		if (f && !f.parsed.ok) expect(f.parsed.errors).toContain('teams.away.color must be #rrggbb');
	});

	it('reports invalid JSON', async () => {
		await writePack(tmp, '{ nope');
		const f = await findPack(tmp);
		expect(f?.parsed).toEqual({ ok: false, errors: ['game.json is not valid JSON'] });
	});

	it('reports a named logo that is missing', async () => {
		await writePack(tmp, packJson(), ['home']);
		const f = await findPack(tmp);
		expect(f?.parsed.ok).toBe(false);
		if (f && !f.parsed.ok) expect(f.parsed.errors).toContain('logos/away.png is missing');
	});

	it('changes the hash when a logo or game.json changes', async () => {
		await writePack(tmp);
		const a = (await findPack(tmp))?.hash;
		await writeFile(path.join(tmp, 'logos', 'away.png'), Buffer.concat([PNG, PNG]));
		const b = (await findPack(tmp))?.hash;
		await writeFile(path.join(tmp, 'game.json'), packJson({ title: 'Other' }));
		const c = (await findPack(tmp))?.hash;
		expect(new Set([a, b, c]).size).toBe(3);
	});
});

describe('copyPackIn', () => {
	it('writes game.json, logos and pack.hash, replacing the old copy', async () => {
		const src = path.join(tmp, 'src');
		const data = path.join(tmp, 'data');
		await writePack(src);
		await mkdir(path.join(data, 'current'), { recursive: true });
		await writeFile(path.join(data, 'current', 'stale.txt'), 'x');
		const f = await findPack(src);
		await copyPackIn(f!, data);
		const cur = path.join(data, 'current');
		expect(JSON.parse(await readFile(path.join(cur, 'game.json'), 'utf8')).title).toBe('Branham vs Eagles');
		expect((await readFile(path.join(cur, 'logos', 'away.png'))).equals(PNG)).toBe(true);
		expect(await readFile(path.join(cur, 'pack.hash'), 'utf8')).toBe(f!.hash);
		await expect(readFile(path.join(cur, 'stale.txt'))).rejects.toThrow();
		await expect(readFile(path.join(data, 'current.tmp', 'game.json'))).rejects.toThrow();
	});
});
