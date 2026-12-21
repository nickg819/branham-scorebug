import { createHash } from 'node:crypto';
import { copyFile, lstat, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import type { Dirent } from 'node:fs';
import path from 'node:path';
import { parseGamePack } from '../shared/gamepack';
import { SPONSOR_FILES } from '../shared/show';

export interface FoundPack {
	dir: string;
	hash: string;
	parsed: ReturnType<typeof parseGamePack>;
}

export type ListDir = (dir: string) => Promise<Dirent[]>;

const GAME = 'game.json';
const LOGOS = ['logos/home.png', 'logos/away.png'] as const;
// every picture a pack may hold, in a fixed order so the hash is stable
const IMAGES: readonly string[] = [...LOGOS, ...SPONSOR_FILES];
export const LOGO_MAX_BYTES = 5 * 1024 * 1024;

// macOS asks once for Documents access; a denial shows up here as EPERM or EACCES
export const DOCS_DENIED = 'The scorebug is not allowed to read your Documents folder. Open System Settings > Privacy & Security > '
	+ 'Files and Folders, turn on Documents Folder for Stream Deck (or Terminal, for the backup app), then quit and reopen it.';

class DeniedError extends Error {}

const errCode = (err: unknown): string | undefined => (err as NodeJS.ErrnoException | null)?.code;
const listDir: ListDir = (dir) => readdir(dir, { withFileTypes: true });

// null when the folder does not exist
async function readNames(dir: string, list: ListDir): Promise<{ files: string[]; folders: string[] } | null> {
	let all: Dirent[];
	try {
		all = await list(dir);
	} catch (err) {
		const code = errCode(err);
		if (code === 'ENOENT') return null;
		throw code === 'EPERM' || code === 'EACCES' ? new DeniedError(DOCS_DENIED) : err;
	}
	const visible = all.filter((e) => !e.name.startsWith('.') && e.name !== '__MACOSX');
	return { files: all.filter((e) => e.isFile()).map((e) => e.name), folders: visible.filter((e) => e.isDirectory()).map((e) => e.name) };
}

// game.json in the folder, else in its only visible subfolder
async function locate(packDir: string, list: ListDir): Promise<string | null> {
	const top = await readNames(packDir, list);
	if (!top) return null;
	if (top.files.includes(GAME)) return packDir;
	if (top.folders.length !== 1) return null;
	const inner = path.join(packDir, top.folders[0]);
	return (await readNames(inner, list))?.files.includes(GAME) ? inner : null;
}

type LogoRead = { buf: Buffer } | { error: string } | null;

// a regular file under the cap; symlinks and folders are refused, a missing file is null
async function readLogo(dir: string, name: string): Promise<LogoRead> {
	const file = path.join(dir, name);
	const st = await lstat(file).catch((err: unknown) => {
		if (errCode(err) === 'ENOENT') return null;
		throw err;
	});
	if (!st) return null;
	if (!st.isFile()) return { error: `${name} is not a regular file` };
	if (st.size > LOGO_MAX_BYTES) return { error: `${name} is larger than 5 MB` };
	return { buf: await readFile(file) };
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
	const { teams, show } = parsed.pack;
	const named: (string | null)[] = [teams.home.logo, teams.away.logo, ...(show?.sponsors ?? []).map((sp) => sp.logo)];
	return IMAGES.filter((l) => named.includes(l) && !have.has(l)).map((l) => `${l} is missing`);
}

// list is a test seam for the directory read
export async function findPack(packDir: string, onError?: (err: unknown) => void, list: ListDir = listDir): Promise<FoundPack | null> {
	try {
		return await readPack(packDir, list);
	} catch (err) {
		if (err instanceof DeniedError) return { dir: packDir, hash: 'denied', parsed: { ok: false, errors: [err.message] } };
		onError?.(err); // a file vanishing mid-read is transient; the next poll retries
		return null;
	}
}

async function readPack(packDir: string, list: ListDir): Promise<FoundPack | null> {
	const dir = await locate(packDir, list);
	if (!dir) return null;
	const json = await readFile(path.join(dir, GAME));
	const hash = createHash('sha1').update(json);
	const have = new Set<string>(); // present, readable or not
	const bad: string[] = [];
	for (const l of IMAGES) {
		const r = await readLogo(dir, l);
		if (r) have.add(l);
		if (r && 'error' in r) bad.push(r.error);
		else if (r) hash.update(l).update(r.buf);
	}
	let parsed = parseJson(json);
	const errors = [...bad, ...missingLogos(parsed, have)];
	if (errors.length) parsed = { ok: false, errors };
	return { dir, hash: hash.digest('hex'), parsed };
}

export interface SwapFs {
	rename(from: string, to: string): Promise<void>;
	rm(target: string): Promise<void>;
}

const realFs: SwapFs = { rename, rm: (t) => rm(t, { recursive: true, force: true }) };
const exists = (p: string): Promise<boolean> => stat(p).then(() => true, () => false);

// a crash mid-swap leaves current.old; put it back if current is gone
export async function restoreCurrent(dataDir: string, fs: SwapFs = realFs): Promise<void> {
	const cur = path.join(dataDir, 'current');
	const old = path.join(dataDir, 'current.old');
	if (!(await exists(cur)) && (await exists(old))) await fs.rename(old, cur);
}

async function stageCopy(found: FoundPack, tmp: string): Promise<void> {
	await mkdir(path.join(tmp, 'logos'), { recursive: true });
	await mkdir(path.join(tmp, 'sponsors'), { recursive: true });
	await copyFile(path.join(found.dir, GAME), path.join(tmp, GAME));
	for (const l of IMAGES) {
		await copyFile(path.join(found.dir, l), path.join(tmp, l)).catch((err: NodeJS.ErrnoException) => {
			if (err.code !== 'ENOENT') throw err;
		});
	}
	await writeFile(path.join(tmp, 'pack.hash'), found.hash, 'utf8');
}

// current -> current.old, tmp -> current; a failed second step puts the old one back
async function swapIn(fs: SwapFs, dataDir: string, log?: (m: string, e?: unknown) => void): Promise<void> {
	const [tmp, cur, old] = ['current.tmp', 'current', 'current.old'].map((n) => path.join(dataDir, n));
	const had = await exists(cur);
	if (had) await fs.rename(cur, old);
	try {
		await fs.rename(tmp, cur);
	} catch (err) {
		if (had) await fs.rename(old, cur);
		throw err;
	}
	await fs.rm(old).catch((err: unknown) => log?.('scorebug: could not remove current.old', err));
}

// built in current.tmp and swapped in, so a half-copied pack is never served
export async function copyPackIn(found: FoundPack, dataDir: string, fs: SwapFs = realFs, log?: (m: string, e?: unknown) => void): Promise<void> {
	await restoreCurrent(dataDir, fs);
	await fs.rm(path.join(dataDir, 'current.tmp'));
	await fs.rm(path.join(dataDir, 'current.old'));
	await stageCopy(found, path.join(dataDir, 'current.tmp'));
	await swapIn(fs, dataDir, log);
}
