import type { Design, Sport } from '../../shared/types';
import type { ScoreBug } from './bug';

// a bug that draws nothing, for a sport that is not built yet; its branch replaces the sport's bug.ts
export class StubBug implements ScoreBug {
	readonly onScreen = false;

	constructor(readonly sport: Sport, readonly design: Design, private readonly root: HTMLElement) {}

	render(): void {}
	play(): void {}
	tick(): void {}
	enter(): void {}
	exit(): void {}
	show(): void {}
	shine(): void {}

	destroy(): void {
		this.root.remove();
	}
}
