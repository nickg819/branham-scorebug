import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { packToGame, parseGamePack } from '../shared/gamepack';
import { IDLE_GAME } from '../shared/idle';
import { quietShow } from '../shared/show';
import type { GamePack, GameState, HubMeta, Sport } from '../shared/types';
import { copyPackIn, findPack, type FoundPack, type SwapFs } from './packwatch';

export interface FlowDeps {
	dataDir: string;
	packDir: string;
	fs?: SwapFs;
	log: (msg: string, err?: unknown) => void;
	meta: Pick<HubMeta, 'pendingPack' | 'pendingSport' | 'packErrors'>;
	current: () => GameState;
	// swap in the loaded game; the core broadcasts and saves
	replaceState: (next: GameState) => void;
	// meta changed; the core broadcasts
	publish: () => void;
}

export interface PackFlow {
	poll(): Promise<void>;
	load(): Promise<void>;
	// a new game of the sport: its waiting pack, else its last pack, else the teams now playing
	start(sport: Sport): Promise<void>;
	dismiss(): void;
	// resolves when queued work has finished
	idle(): Promise<void>;
}

// logo URLs carry the pack hash, so a re-made pack with the same teams still redraws its logos
export function packGame(pack: GamePack, hash: string | null): GameState {
	const g = packToGame(pack);
	const tag = (logo: string | null): string | null => (logo && hash ? `${logo}?p=${hash.slice(0, 8)}` : logo);
	const teams = { home: { ...g.teams.home, logo: tag(g.teams.home.logo) }, away: { ...g.teams.away, logo: tag(g.teams.away.logo) } };
	const sponsors = g.show.content.sponsors.map((sp) => ({ ...sp, logo: tag(sp.logo) }));
	return { ...g, teams, show: { ...g.show, content: { ...g.show.content, sponsors } } };
}

async function loadedHash(dataDir: string): Promise<string | null> {
	try { return (await readFile(path.join(dataDir, 'current', 'pack.hash'), 'utf8')).trim(); } catch { return null; }
}

interface FlowState {
	dismissed: string | null;
	pendingHash: string | null;
	loadError: { hash: string; msg: string } | null;
	polling: boolean;
	chain: Promise<void>;
	seenErrors: Set<string>;
}

// one log line per distinct read error
function logOnce(d: FlowDeps, st: FlowState): (err: unknown) => void {
	return (err) => {
		const msg = err instanceof Error ? err.message : String(err);
		if (st.seenErrors.has(msg)) return;
		st.seenErrors.add(msg);
		d.log('scorebug: pack read failed', err);
	};
}

function setMeta(d: FlowDeps, pending: HubMeta['pendingPack'], errors: string[], sport: Sport | null = null): void {
	const same = d.meta.pendingPack?.title === pending?.title && d.meta.pendingSport === (pending ? sport : null)
		&& d.meta.packErrors.join('\n') === errors.join('\n');
	if (same) return;
	d.meta.pendingPack = pending;
	d.meta.pendingSport = pending ? sport : null;
	d.meta.packErrors = errors;
	d.publish();
}

async function check(d: FlowDeps, st: FlowState): Promise<void> {
	const f = await findPack(d.packDir, logOnce(d, st));
	const pending = f && f.parsed.ok && f.hash !== st.dismissed && f.hash !== (await loadedHash(d.dataDir));
	st.pendingHash = pending && f ? f.hash : null;
	if (!f) return setMeta(d, null, []);
	if (!f.parsed.ok) return setMeta(d, null, f.parsed.errors);
	const failed = st.loadError?.hash === f.hash ? [st.loadError.msg] : [];
	setMeta(d, pending ? { title: f.parsed.pack.title } : null, pending ? failed : [], f.parsed.pack.sport);
}

async function swapAndReplace(d: FlowDeps, st: FlowState, f: FoundPack, pack: GamePack): Promise<void> {
	try {
		await copyPackIn(f, d.dataDir, d.fs, d.log);
	} catch (err) {
		const reason = err instanceof Error ? err.message : String(err);
		st.loadError = { hash: f.hash, msg: `Could not load the game pack: ${reason}` };
		d.log('scorebug: pack load failed', err);
		return setMeta(d, d.meta.pendingPack, [st.loadError.msg], d.meta.pendingSport);
	}
	st.pendingHash = null;
	st.loadError = null;
	d.meta.pendingPack = null;
	d.meta.pendingSport = null;
	d.meta.packErrors = [];
	const next = packGame(pack, f.hash);
	const now = d.current();
	d.replaceState({ ...next, visible: now.visible, show: { ...next.show, stats: now.show.stats, autoCards: now.show.autoCards } }); // season stats and the cards' switch outlast a game
}

// loads only the pack the operator was shown; a changed pack re-prompts instead
async function doLoad(d: FlowDeps, st: FlowState): Promise<void> {
	if (!d.meta.pendingPack || !st.pendingHash) return;
	const f = await findPack(d.packDir, logOnce(d, st));
	if (!f || !f.parsed.ok || f.hash !== st.pendingHash) return check(d, st);
	await swapAndReplace(d, st, f, f.parsed.pack);
}

async function startSport(d: FlowDeps, st: FlowState, sport: Sport): Promise<void> {
	if (d.meta.pendingPack && d.meta.pendingSport === sport) return doLoad(d, st);
	const last = await currentPackState(d.dataDir);
	const now = d.current();
	const game = last?.sport === sport ? last : IDLE_GAME[sport](now.teams);
	d.replaceState({ ...game, design: now.design, visible: now.visible, show: quietShow(now.show) }); // the broadcast content stays with a sport switch
}

function dismiss(d: FlowDeps, st: FlowState): void {
	if (!d.meta.pendingPack) return;
	st.dismissed = st.pendingHash;
	setMeta(d, null, []);
}

export function createPackFlow(d: FlowDeps): PackFlow {
	const st: FlowState = { dismissed: null, pendingHash: null, loadError: null, polling: false, chain: Promise.resolve(), seenErrors: new Set() };
	const run = (fn: () => Promise<void>, what: string): Promise<void> => {
		st.chain = st.chain.then(fn).catch((err) => d.log(`scorebug: pack ${what} failed`, err));
		return st.chain;
	};
	// never two polls at once; a poll queued behind a load still runs
	const poll = (): Promise<void> => {
		if (st.polling) return st.chain;
		st.polling = true;
		return run(() => check(d, st), 'poll').finally(() => { st.polling = false; });
	};
	return {
		poll,
		load: () => run(() => doLoad(d, st), 'load'),
		start: (sport) => run(() => startSport(d, st, sport), 'start'),
		dismiss: () => dismiss(d, st),
		idle: () => st.chain,
	};
}

// the pack last loaded, so a wiped state.json still comes back as that game
export async function currentPackState(dataDir: string): Promise<GameState | null> {
	try {
		const parsed = parseGamePack(JSON.parse(await readFile(path.join(dataDir, 'current', 'game.json'), 'utf8')));
		return parsed.ok ? packGame(parsed.pack, await loadedHash(dataDir)) : null;
	} catch {
		return null;
	}
}
