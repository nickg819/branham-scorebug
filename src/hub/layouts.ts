import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { SPORTS } from '../shared/actions';
import { parseLayouts, type CardLayout, type LayoutView, type SavedLayouts } from '../shared/layout';
import type { Sport } from '../shared/types';
import { writeJson } from './store';

// the control panel's card layouts, kept apart from the game so a reset or a new game leaves them alone
const FILE = 'layouts.json';

// a missing or damaged file means the usual layout
export async function loadLayouts(dir: string): Promise<SavedLayouts> {
	try {
		const raw = JSON.parse(await readFile(path.join(dir, FILE), 'utf8')) as Record<string, unknown> | null;
		return Object.fromEntries(SPORTS.map((sport) => [sport, parseLayouts(raw?.[sport])]));
	} catch {
		return {};
	}
}

export const saveLayouts = (dir: string, all: SavedLayouts): Promise<void> => writeJson(dir, FILE, all);

// null puts the usual layout back
export function withLayout(all: SavedLayouts, sport: Sport, view: LayoutView, columns: CardLayout | null): SavedLayouts {
	const { [view]: _old, ...others } = all[sport] ?? {};
	return { ...all, [sport]: columns ? { ...others, [view]: columns } : others };
}
