import { itemCount, type LowerKind, type ShowState, type SlateKind } from '../shared/show';
import type { GameState, Sport } from '../shared/types';
import { NEUTRAL, spec, type KeySettings, type KeySpec } from './keyspec';

// Broadcast keys work the same in every sport: full-screen cards, lower thirds, and one key to clear them
export type ShowKind = 'slate' | 'lower' | 'clearShow';
export type ShowSettings = { slate?: SlateKind; lower?: LowerKind | 'skip' };

const NAVY = '#151d41';
const ON_AIR = '#b3261e'; // tally red: this graphic is on screen

const BREAK_NAME: Partial<Record<Sport, string>> = { volleyball: 'BREAK', baseball: 'BREAK' };

function slateName(kind: SlateKind, sport: Sport): string {
	switch (kind) {
		case 'starting': return 'SOON';
		case 'halftime': return BREAK_NAME[sport] ?? 'HALF';
		case 'final': return 'FINAL';
		case 'technical': return 'TECH';
		case 'weather': return 'DELAY';
	}
}

function slateFace(set: KeySettings, s: GameState): KeySpec {
	if (!set.slate) return spec(NEUTRAL, 'CARD', '?');
	const up = s.show.slate === set.slate;
	return spec(up ? ON_AIR : NAVY, 'CARD', slateName(set.slate, s.sport), up ? 'ON AIR' : 'SHOW');
}

const LOWER_TOP: Record<LowerKind, string> = { announcer: 'ANNOUNCER', message: 'MESSAGE', sponsor: 'SPONSOR' };

// which item the next press shows, e.g. '2 OF 5'
const nextOf = (show: ShowState, kind: 'message' | 'sponsor'): string => `NEXT ${show.next[kind] + 1} OF ${itemCount(show.content, kind)}`;

function lowerFace(set: KeySettings, s: GameState): KeySpec {
	const kind = set.lower === 'skip' ? 'message' : set.lower;
	if (!kind) return spec(NEUTRAL, 'LOWER 3RD', '?');
	if (itemCount(s.show.content, kind) === 0) return spec(NEUTRAL, LOWER_TOP[kind], '-', 'NONE SET');
	if (set.lower === 'skip') return spec(NAVY, 'MESSAGE', 'SKIP', nextOf(s.show, 'message'));
	const up = s.show.lower?.kind === kind;
	if (kind === 'announcer') return spec(up ? ON_AIR : NAVY, 'ANNOUNCER', up ? 'HIDE' : 'SHOW', s.show.content.announcer.toUpperCase());
	return spec(up ? ON_AIR : NAVY, LOWER_TOP[kind], up ? 'NEXT' : 'SHOW', nextOf(s.show, kind));
}

function clearFace(_set: KeySettings, s: GameState): KeySpec {
	const up = s.show.slate !== null || s.show.lower !== null || s.show.stat !== null;
	return spec(up ? ON_AIR : NEUTRAL, 'GRAPHICS', 'CLEAR', up ? 'ON AIR' : 'NONE UP');
}

export const SHOW_FACES: Record<ShowKind, (set: KeySettings, s: GameState) => KeySpec> = { slate: slateFace, lower: lowerFace, clearShow: clearFace };

// null when the key has no setting yet
export function showAction(kind: ShowKind, set: KeySettings): unknown {
	if (kind === 'clearShow') return { type: 'clearShow' };
	if (kind === 'slate') return set.slate ? { type: 'slate', kind: set.slate } : null;
	if (set.lower === 'skip') return { type: 'skipMessage' };
	return set.lower ? { type: 'lower', kind: set.lower } : null;
}
