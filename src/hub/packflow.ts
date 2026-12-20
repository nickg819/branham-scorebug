import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { packToGame, parseGamePack } from '../shared/gamepack';
import type { GameState, HubMeta } from '../shared/types';
import { copyPackIn, findPack } from './packwatch';

export interface FlowDeps {
	dataDir: string;
	packDir: string;
	log: (msg: string, err?: unknown) => void;
	meta: Pick<HubMeta, 'pendingPack' | 'packErrors'>;
	isVisible: () => boolean;
	// swap in the loaded game; the core broadcasts and saves
	replaceState: (next: GameState) => void;
	// meta changed; the core broadcasts
	publish: () => void;
}

export interface PackFlow {
	poll(): Promise<void>;
	load(): Promise<void>;
	dismiss(): void;
}

async function loadedHash(dataDir: string): Promise<string | null> {
	try { return (await readFile(path.join(dataDir, 'current', 'pack.hash'), 'utf8')).trim(); } catch { return null; }
}

export function createPackFlow(d: FlowDeps): PackFlow {
	let dismissed: string | null = null;
	let pendingHash: string | null = null;
	let polling = false;
	let chain: Promise<void> = Promise.resolve();

	function setMeta(pending: HubMeta['pendingPack'], errors: string[]): void {
		const same = d.meta.pendingPack?.title === pending?.title && d.meta.packErrors.join('\n') === errors.join('\n');
		if (same) return;
		d.meta.pendingPack = pending;
		d.meta.packErrors = errors;
		d.publish();
	}

	async function check(): Promise<void> {
		const f = await findPack(d.packDir);
		const pending = f && f.parsed.ok && f.hash !== dismissed && f.hash !== (await loadedHash(d.dataDir));
		pendingHash = pending && f ? f.hash : null;
		if (!f) return setMeta(null, []);
		if (!f.parsed.ok) return setMeta(null, f.parsed.errors);
		setMeta(pending ? { title: f.parsed.pack.title } : null, []);
	}

	const run = (fn: () => Promise<void>, what: string): Promise<void> => {
		chain = chain.then(fn).catch((err) => d.log(`scorebug: pack ${what} failed`, err));
		return chain;
	};

	// never two polls at once; a poll queued behind a load still runs
	function poll(): Promise<void> {
		if (polling) return chain;
		polling = true;
		return run(check, 'poll').finally(() => { polling = false; });
	}

	async function doLoad(): Promise<void> {
		if (!d.meta.pendingPack) return;
		const f = await findPack(d.packDir);
		if (!f || !f.parsed.ok) return;
		await copyPackIn(f, d.dataDir);
		pendingHash = null;
		d.meta.pendingPack = null;
		d.meta.packErrors = [];
		d.replaceState({ ...packToGame(f.parsed.pack), visible: d.isVisible() });
	}

	const load = (): Promise<void> => run(doLoad, 'load');

	function dismiss(): void {
		if (!d.meta.pendingPack) return;
		dismissed = pendingHash;
		setMeta(null, []);
	}

	return { poll, load, dismiss };
}

// the pack last loaded, so a wiped state.json still comes back as that game
export async function currentPackState(dataDir: string): Promise<GameState | null> {
	try {
		const parsed = parseGamePack(JSON.parse(await readFile(path.join(dataDir, 'current', 'game.json'), 'utf8')));
		return parsed.ok ? packToGame(parsed.pack) : null;
	} catch {
		return null;
	}
}
