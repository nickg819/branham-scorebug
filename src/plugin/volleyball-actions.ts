import type { SingletonAction } from '@elgato/streamdeck';
import type { KeySettings } from './keyspec';

// the Stream Deck actions of volleyball; registered by plugin.ts
export const VOLLEYBALL_ACTIONS: Array<new () => SingletonAction<KeySettings>> = [];
