import type { SingletonAction } from '@elgato/streamdeck';
import type { KeySettings } from './keyspec';

// the Stream Deck actions of football; registered by plugin.ts
export const FOOTBALL_ACTIONS: Array<new () => SingletonAction<KeySettings>> = [];
