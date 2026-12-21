import type { Hub } from '../../src/hub/server';
import type { BasketballState } from '../../src/shared/types';

// a hub running the default basketball game, so a test can read its scores
export type BasketballHub = Omit<Hub, 'getState'> & { getState(): BasketballState };
export const asBasketball = (hub: Hub): BasketballHub => hub as BasketballHub;
