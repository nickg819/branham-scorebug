import type { GameEvent } from '../../shared/types';

// What the bug page does with hub messages, kept free of the DOM so it can be tested.
// The hub sends a change's events just before its state; events wait for that state.
export class PageFlow {
	private started = false;
	private pending: GameEvent[] = [];

	event(e: GameEvent): void {
		if (this.started) this.pending.push(e);
	}

	// stream dropped: events without their state would replay stale animations (an entrance) after reconnect
	drop(): void {
		this.pending = [];
	}

	// first: no bug yet, mount it with its entrance; events: play these after rendering the state
	state(): { first: boolean; events: GameEvent[] } {
		const first = !this.started;
		this.started = true;
		const events = this.pending;
		this.pending = [];
		return { first, events };
	}
}

// brings the bug in line with state.visible when an enter or exit was missed (reset, reconnect)
export function reconcile(visible: boolean, onScreen: boolean): 'enter' | 'exit' | null {
	if (visible === onScreen) return null;
	return visible ? 'enter' : 'exit';
}
