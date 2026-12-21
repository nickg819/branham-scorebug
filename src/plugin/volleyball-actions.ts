import { action, type SingletonAction } from '@elgato/streamdeck';
import { ID, KeyBase } from './key-base';
import type { KeySettings } from './keyspec';

@action({ UUID: `${ID}.call` })
class CallAction extends KeyBase { protected readonly kind = 'call'; }

@action({ UUID: `${ID}.vbcard` })
class VbCardAction extends KeyBase { protected readonly kind = 'vbCard'; }

@action({ UUID: `${ID}.sub` })
class SubAction extends KeyBase { protected readonly kind = 'sub'; }

@action({ UUID: `${ID}.serve` })
class ServeAction extends KeyBase { protected readonly kind = 'serve'; }

@action({ UUID: `${ID}.setswon` })
class SetsWonAction extends KeyBase { protected readonly kind = 'setsWon'; }

@action({ UUID: `${ID}.setnumber` })
class SetNumberAction extends KeyBase { protected readonly kind = 'setNumber'; }

// the Stream Deck actions of volleyball; registered by plugin.ts
export const VOLLEYBALL_ACTIONS: Array<new () => SingletonAction<KeySettings>> = [
	CallAction, VbCardAction, SubAction, ServeAction, SetsWonAction, SetNumberAction,
];
