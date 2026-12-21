import type { BugFactory } from '../bug';
import { StubBug } from '../stub';

// not built yet: draws nothing
export const footballBug: BugFactory = (root, design) => new StubBug('football', design, root);
