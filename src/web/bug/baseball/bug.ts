import type { BugFactory } from '../bug';
import { StubBug } from '../stub';

// not built yet: draws nothing
export const baseballBug: BugFactory = (root, design) => new StubBug('baseball', design, root);
