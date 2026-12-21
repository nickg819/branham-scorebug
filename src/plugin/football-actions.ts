import { action, type SingletonAction } from '@elgato/streamdeck';
import { ID, KeyBase } from './key-base';
import type { KeySettings } from './keyspec';

@action({ UUID: `${ID}.fbscore` })
class FootballScoreAction extends KeyBase { protected readonly kind = 'fbScore'; }

@action({ UUID: `${ID}.try` })
class TryAction extends KeyBase { protected readonly kind = 'try'; }

@action({ UUID: `${ID}.downs` })
class DownsAction extends KeyBase { protected readonly kind = 'downs'; }

@action({ UUID: `${ID}.flag` })
class FlagAction extends KeyBase { protected readonly kind = 'flag'; }

@action({ UUID: `${ID}.turnover` })
class TurnoverAction extends KeyBase { protected readonly kind = 'turnover'; }

@action({ UUID: `${ID}.series` })
class SeriesAction extends KeyBase { protected readonly kind = 'series'; }

@action({ UUID: `${ID}.twominute` })
class TwoMinuteAction extends KeyBase { protected readonly kind = 'twoMinute'; }

@action({ UUID: `${ID}.downbar` })
class DownBarAction extends KeyBase { protected readonly kind = 'downBar'; }

// the Stream Deck actions of football; registered by plugin.ts
export const FOOTBALL_ACTIONS: Array<new () => SingletonAction<KeySettings>> = [
	FootballScoreAction, TryAction, DownsAction, FlagAction, TurnoverAction, SeriesAction, TwoMinuteAction, DownBarAction,
];
