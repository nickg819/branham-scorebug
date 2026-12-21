import type { BugFactory } from '../bug';
import { StubBug } from '../stub';

// not built yet: draws nothing
export const volleyballBug: BugFactory = (root, design) => new StubBug('volleyball', design, root);
