import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseGamePack } from '../shared/gamepack';

export interface FoundPack {
	dir: string;
	hash: string;
	parsed: ReturnType<typeof parseGamePack>;
}

const GAME = 'game.json';
const LOGOS = ['logos/home.png', 'logos/away.png'] as const;

async function readNames(dir: string): Promise<{ files: string[]; folders: string[] } | null> {
	try {
		const all = await readdir(dir, { withFileTypes: true });
		const visible = all.filter((e) => !e.name.startsWith('.') && e.name !== '__MACOSX');
		return { files: all.filter((e) => e.isFile()).map((e) => e.name), folders: visible.filter((e) => e.isDirectory()).map((e) => e.name) };
	} catch {
		return null;
	}
}

// game.json in the folder, else in its only visible subfolder
async function locate(packDir: string): Promise<string | null> {
	const top = await readNames(packDir);
	if (!top) return null;
	if (top.files.includes(GAME)) return packDir;
	if (top.folders.length !== 1) return null;
	const inner = path.join(packDir, top.folders[0]);
	return (await readNames(inner))?.files.includes(GAME) ? inner : null;
}

async function readOptional(file: string): Promise<Buffer | null> {
	try { return await readFile(file); } catch { return null; }
}

function parseJson(buf: Buffer): ReturnType<typeof parseGamePack> {
	try {
		return parseGamePack(JSON.parse(buf.toString('utf8')));
	} catch {
		return { ok: false, errors: ['game.json is not valid JSON'] };
	}
}

function missingLogos(parsed: ReturnType<typeof parseGamePack>, have: Set<string>): string[] {
	if (!parsed.ok) return [];
	const named = [parsed.pack.teams.home.logo, parsed.pack.teams.away.logo];
	return LOGOS.filter((l) => named.includes(l) && !have.has(l)).map((l) => `${l} is missing`);
}

export async function findPack(packDir: string): Promise<FoundPack | null> {
	const dir = await locate(packDir);
	if (!dir) return null;
	const json = await readFile(path.join(dir, GAME));
	const hash = createHash('sha1').update(json);
	const have = new Set<string>();
	for (const l of LOGOS) {
		const buf = await readOptional(path.join(dir, l));
		if (buf) { have.add(l); hash.update(l).update(buf); }
	}
	let parsed = parseJson(json);
	const missing = missingLogos(parsed, have);
	if (missing.length) parsed = { ok: false, errors: missing };
	return { dir, hash: hash.digest('hex'), parsed };
}

// built in current.tmp and swapped in, so a half-copied pack is never served
export async function copyPackIn(found: FoundPack, dataDir: string): Promise<void> {
	const tmp = path.join(dataDir, 'current.tmp');
	const cur = path.join(dataDir, 'current');
	await rm(tmp, { recursive: true, force: true });
	await mkdir(path.join(tmp, 'logos'), { recursive: true });
	await copyFile(path.join(found.dir, GAME), path.join(tmp, GAME));
	for (const l of LOGOS) {
		await copyFile(path.join(found.dir, l), path.join(tmp, l)).catch((err: NodeJS.ErrnoException) => {
			if (err.code !== 'ENOENT') throw err;
		});
	}
	await writeFile(path.join(tmp, 'pack.hash'), found.hash, 'utf8');
	await rm(cur, { recursive: true, force: true });
	await rename(tmp, cur);
}
