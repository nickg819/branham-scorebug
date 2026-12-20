import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { GameState } from '../shared/types';
import { clockRemaining } from '../shared/rules';

export interface SavedState {
	savedAt: number;
	state: GameState;
}

const FILE = 'state.json';

// temp file plus rename, so a crash mid-write never leaves a half file
export async function saveState(dir: string, s: GameState, now: number): Promise<void> {
	await mkdir(dir, { recursive: true });
	const tmp = path.join(dir, `${FILE}.tmp`);
	await writeFile(tmp, JSON.stringify({ savedAt: now, state: s }), 'utf8');
	await rename(tmp, path.join(dir, FILE));
}

function isSaved(v: unknown): v is SavedState {
	if (typeof v !== 'object' || v === null) return false;
	const { savedAt, state } = v as { savedAt?: unknown; state?: unknown };
	if (typeof savedAt !== 'number' || typeof state !== 'object' || state === null) return false;
	return (state as { version?: unknown }).version === 1;
}

export async function loadState(dir: string): Promise<SavedState | null> {
	try {
		const parsed: unknown = JSON.parse(await readFile(path.join(dir, FILE), 'utf8'));
		return isSaved(parsed) ? parsed : null;
	} catch {
		return null;
	}
}

// clock comes back paused at what it showed at save time; a showing note is hidden
export function restoreState(saved: SavedState): GameState {
	const { state, savedAt } = saved;
	return {
		...state,
		clock: { remainingMs: clockRemaining(state.clock, savedAt), runningSince: null },
		note: { ...state.note, until: null },
	};
}
