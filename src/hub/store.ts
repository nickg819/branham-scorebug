import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { addedModule, isAddedState } from '../shared/added-sports';
import type { BasketballState, GameState, SoccerState } from '../shared/types';
import { clockRemaining } from '../shared/rules';
import { restoreShow } from '../shared/show';

export interface SavedState {
	savedAt: number;
	state: GameState;
}

const FILE = 'state.json';

// temp file plus rename, so a crash mid-write never leaves a half file
export async function writeJson(dir: string, file: string, value: unknown): Promise<void> {
	await mkdir(dir, { recursive: true });
	const tmp = path.join(dir, `${file}.tmp`);
	await writeFile(tmp, JSON.stringify(value), 'utf8');
	await rename(tmp, path.join(dir, file));
}

export const saveState = (dir: string, s: GameState, now: number): Promise<void> => writeJson(dir, FILE, { savedAt: now, state: s });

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

const PARTS = ['rules', 'teams', 'clock', 'note'] as const;
const SIDES = ['home', 'away'] as const;

const hasObject = (v: unknown): boolean => typeof v === 'object' && v !== null;

// isSaved only checks the version; a hand-edited or damaged file can still lack parts
function checkShape(s: GameState): void {
	for (const k of PARTS) if (!hasObject(s[k])) throw new Error(`state.json has no ${k}`);
	for (const t of SIDES) if (!s.teams[t]) throw new Error(`state.json has no ${t} team`);
	if (isAddedState(s)) addedModule(s.sport).checkShape(s);
	else checkScored(s);
}

// basketball and soccer both keep a score per team
function checkScored(s: BasketballState | SoccerState): void {
	if (!hasObject(s.scores)) throw new Error('state.json has no scores');
	for (const t of SIDES) if (!s.scores[t]) throw new Error(`state.json has no ${t} team`);
	if (s.sport === 'soccer') checkSoccerShape(s);
}

function checkSoccerShape(s: SoccerState): void {
	if (typeof s.period !== 'string') throw new Error('state.json has no period');
	if (!hasObject(s.pending)) throw new Error('state.json has no pending');
	for (const t of SIDES) {
		if (!Array.isArray(s.scores[t].pk)) throw new Error(`state.json has no ${t} kicks`);
		if (typeof s.pending[t] !== 'string') throw new Error(`state.json has no ${t} pending name`);
	}
}

// clock comes back paused at what it showed at save time; a showing note is hidden. Throws on a damaged state
export function restoreState(saved: SavedState): GameState {
	const { state, savedAt } = saved;
	checkShape(state);
	const restored = {
		...state,
		clock: { remainingMs: clockRemaining(state.clock, savedAt), runningSince: null },
		note: { ...state.note, until: null },
		show: restoreShow(state.show), // a state saved before 1.4 has none
		...(state.sport === 'basketball' && !hasObject(state.pending) ? { pending: { home: '', away: '' } } : {}), // nor before 1.6
	};
	return isAddedState(restored) ? addedModule(restored.sport).restore(restored) : restored;
}
