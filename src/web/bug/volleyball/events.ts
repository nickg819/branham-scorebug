import { GOAL_MS, WIPE_MS } from '../../../shared/constants';
import type { Design, GameEvent, StripText, TeamInfo } from '../../../shared/types';
import { timeoutText } from '../../../shared/volleyball/text';
import type { CalloutTiming } from '../word-callout';

export type Rally = Extract<GameEvent, { type: 'rally' }>;
export type Won = NonNullable<Rally['won']>;
export type TimeoutCalled = Extract<GameEvent, { type: 'teamTimeout' }>;

export const WON_TIMING: CalloutTiming = { ms: GOAL_MS, wipeMs: WIPE_MS, letterMs: 70, whoDelay: 480, shineDelay: 760 };

export const timeoutStrip = (e: TimeoutCalled, t: TeamInfo, design: Design): StripText =>
	({ text: timeoutText(t.name, e.left, design), team: e.team, glyphs: [] });
