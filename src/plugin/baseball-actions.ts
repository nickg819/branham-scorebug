import type { SingletonAction } from '@elgato/streamdeck';
import type { KeySettings } from './keyspec';

// the Stream Deck actions of baseball; registered by plugin.ts
export const BASEBALL_ACTIONS: Array<new () => SingletonAction<KeySettings>> = [];
