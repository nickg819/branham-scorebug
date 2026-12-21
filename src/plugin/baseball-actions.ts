import { action, type SingletonAction } from '@elgato/streamdeck';
import { ID, KeyBase } from './key-base';
import type { KeySettings } from './keyspec';

@action({ UUID: `${ID}.pitch` })
class PitchAction extends KeyBase { protected readonly kind = 'pitch'; }

@action({ UUID: `${ID}.play` })
class PlayAction extends KeyBase { protected readonly kind = 'play'; }

@action({ UUID: `${ID}.base` })
class BaseAction extends KeyBase { protected readonly kind = 'base'; }

@action({ UUID: `${ID}.countfix` })
class CountFixAction extends KeyBase { protected readonly kind = 'countFix'; }

@action({ UUID: `${ID}.linescore` })
class LineScoreAction extends KeyBase { protected readonly kind = 'lineScore'; }

@action({ UUID: `${ID}.pitcher` })
class PitcherAction extends KeyBase { protected readonly kind = 'pitcher'; }

@action({ UUID: `${ID}.teamstat` })
class TeamStatAction extends KeyBase { protected readonly kind = 'teamStat'; }

// the Stream Deck actions of baseball; registered by plugin.ts
export const BASEBALL_ACTIONS: Array<new () => SingletonAction<KeySettings>> = [
	PitchAction, PlayAction, BaseAction, CountFixAction, LineScoreAction, PitcherAction, TeamStatAction,
];
