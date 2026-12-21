import { mkdir, mkdtemp, readFile, rename, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOCS_DENIED, LOGO_MAX_BYTES, copyPackIn, findPack, restoreCurrent, type SwapFs } from '../../src/hub/packwatch';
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

describe('findPack read errors', () => {
	const failWith = (code: string) => () => Promise.reject(Object.assign(new Error(code), { code }));

	it('turns a denied Documents folder into a pack error', async () => {
		for (const code of ['EPERM', 'EACCES']) {
			const f = await findPack(tmp, undefined, failWith(code));
			expect(f?.parsed).toEqual({ ok: false, errors: [DOCS_DENIED] });
		}
	});

	it('treats a missing folder as no pack, with no error', async () => {
		const errors: unknown[] = [];
		expect(await findPack(tmp, (e) => errors.push(e), failWith('ENOENT'))).toBeNull();
		expect(errors).toEqual([]);
	});

	it('rejects a logo larger than the cap', async () => {
		await writePack(tmp, packJson(), ['home']);
		await writeFile(path.join(tmp, 'logos', 'away.png'), Buffer.alloc(LOGO_MAX_BYTES + 1));
		const f = await findPack(tmp);
		expect(f?.parsed).toEqual({ ok: false, errors: ['logos/away.png is larger than 5 MB'] });
	});

	it('rejects a logo that is not a regular file', async () => {
		await writePack(tmp, packJson(), ['home']);
		await mkdir(path.join(tmp, 'logos', 'away.png'));
		const f = await findPack(tmp);
		expect(f?.parsed).toEqual({ ok: false, errors: ['logos/away.png is not a regular file'] });
	});

	it.skipIf(process.platform === 'win32')('does not follow a symlinked logo', async () => {
		await writePack(tmp, packJson(), ['home']);
		await writeFile(path.join(tmp, 'elsewhere.png'), PNG);
		await symlink(path.join(tmp, 'elsewhere.png'), path.join(tmp, 'logos', 'away.png'));
		const f = await findPack(tmp);
		expect(f?.parsed).toEqual({ ok: false, errors: ['logos/away.png is not a regular file'] });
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

describe('copyPackIn swap safety', () => {
	const real: SwapFs = { rename, rm: (t) => rm(t, { recursive: true, force: true }) };
	const readTitle = async (dir: string) => JSON.parse(await readFile(path.join(dir, 'current', 'game.json'), 'utf8')).title as string;

	async function seed(): Promise<{ data: string; found: NonNullable<Awaited<ReturnType<typeof findPack>>> }> {
		const data = path.join(tmp, 'data');
		await mkdir(path.join(data, 'current'), { recursive: true });
		await writeFile(path.join(data, 'current', 'game.json'), JSON.stringify({ title: 'OLD' }));
		await writePack(path.join(tmp, 'src'));
		return { data, found: (await findPack(path.join(tmp, 'src')))! };
	}

	it('keeps the old current/ when the second rename fails', async () => {
		const { data, found } = await seed();
		const fs: SwapFs = { ...real, rename: (a, b) => (a.endsWith('current.tmp') ? Promise.reject(new Error('EPERM')) : rename(a, b)) };
		await expect(copyPackIn(found, data, fs)).rejects.toThrow('EPERM');
		expect(await readTitle(data)).toBe('OLD');
	});

	it('keeps the old current/ when it cannot be moved aside', async () => {
		const { data, found } = await seed();
		const fs: SwapFs = { ...real, rename: () => Promise.reject(new Error('EBUSY')) };
		await expect(copyPackIn(found, data, fs)).rejects.toThrow('EBUSY');
		expect(await readTitle(data)).toBe('OLD');
	});

	it('succeeds when cleanup of current.old fails, and logs it', async () => {
		const { data, found } = await seed();
		const logs: string[] = [];
		let swapped = false;
		const flaky: SwapFs = {
			rename: async (a, b) => { await rename(a, b); swapped = swapped || a.endsWith('current.tmp'); },
			rm: (t) => (swapped && t.endsWith('current.old') ? Promise.reject(new Error('EBUSY')) : real.rm(t)),
		};
		await copyPackIn(found, data, flaky, (m) => logs.push(m));
		expect(await readTitle(data)).toBe('Branham vs Eagles');
		expect(logs).toHaveLength(1);
	});

	it('restores current.old when current is missing, and drops a stale current.tmp', async () => {
		const data = path.join(tmp, 'data');
		await mkdir(path.join(data, 'current.old'), { recursive: true });
		await writeFile(path.join(data, 'current.old', 'game.json'), JSON.stringify({ title: 'OLD' }));
		await restoreCurrent(data);
		expect(await readTitle(data)).toBe('OLD');
		await mkdir(path.join(data, 'current.tmp'), { recursive: true });
		await writeFile(path.join(data, 'current.tmp', 'junk'), 'x');
		await writePack(path.join(tmp, 'src'));
		await copyPackIn((await findPack(path.join(tmp, 'src')))!, data);
		await expect(readFile(path.join(data, 'current', 'junk'))).rejects.toThrow();
		expect(await readTitle(data)).toBe('Branham vs Eagles');
	});
});

describe('sponsor logos in a pack', () => {
	const show = { announcer: '', messages: [], sponsors: [{ name: 'Pizza', logo: 'sponsors/1.png' }] };

	it('reports a named sponsor logo that is missing', async () => {
		await writePack(tmp, packJson({ show }));
		expect((await findPack(tmp))?.parsed).toEqual({ ok: false, errors: ['sponsors/1.png is missing'] });
	});

	it('copies it in, and a new logo changes the hash', async () => {
		await writePack(tmp, packJson({ show }));
		await mkdir(path.join(tmp, 'sponsors'));
		await writeFile(path.join(tmp, 'sponsors', '1.png'), PNG);
		const f = await findPack(tmp);
		expect(f?.parsed.ok).toBe(true);
		const data = path.join(tmp, 'data');
		await copyPackIn(f!, data);
		expect((await readFile(path.join(data, 'current', 'sponsors', '1.png'))).equals(PNG)).toBe(true);
		await writeFile(path.join(tmp, 'sponsors', '1.png'), Buffer.concat([PNG, PNG]));
		expect((await findPack(tmp))?.hash).not.toBe(f!.hash);
	});
});
