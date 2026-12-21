import type { KeyAction } from '@elgato/streamdeck';
import type { Hub } from '../hub/server';
import type { Sport } from '../shared/types';
import { keySpecFor, renderKeySvg, sportToLoad, type KeyKind, type KeySettings, type KeySpec } from './keys';

interface Tracked { action: KeyAction<KeySettings>; kind: KeyKind; settings: KeySettings; last: string; armed?: NodeJS.Timeout }

const TICK_MS = 1000;
const TIMED: ReadonlySet<KeyKind> = new Set(['clock', 'clockAdjust', 'period']);
const CONFIRM_MS = 5000;
const CONFIRM: KeySpec = { bg: '#7a1f1f', fg: '#ffffff', top: 'REPLACE', main: 'GAME?', bottom: 'PRESS AGAIN' };
const BUSY: KeySpec = { bg: '#1b1c20', fg: '#ffffff', top: 'PORT', main: 'BUSY' };
const FAILED: KeySpec = { bg: '#1b1c20', fg: '#ffffff', top: 'HUB', main: 'ERROR' };

// visible keys, the hub they read, and a cache so unchanged keys are not re-sent
export class LiveKeys {
	private hub: Hub | null = null;
	private failed: KeySpec | null = null;
	private readonly keys = new Map<string, Tracked>();

	constructor(readonly log: (msg: string, err?: unknown) => void) {}

	attach(hub: Hub): void {
		this.hub = hub;
		hub.onChange(() => this.redrawAll());
		setInterval(() => this.tick(), TICK_MS);
	}

	// the hub did not start: PORT BUSY when another program holds the port, else HUB ERROR
	markFailed(err: unknown): void {
		this.failed = (err as NodeJS.ErrnoException | null)?.code === 'EADDRINUSE' ? BUSY : FAILED;
		this.redrawAll();
	}

	getHub(): Hub | null {
		return this.hub;
	}

	track(action: KeyAction<KeySettings>, kind: KeyKind, settings: KeySettings): void {
		this.disarm(this.keys.get(action.id));
		this.keys.set(action.id, { action, kind, settings, last: '' });
		this.draw(this.keys.get(action.id));
	}

	// a load key asks before it replaces the game; false when the press is not a load key's
	pressLoad(id: string): boolean {
		const t = this.keys.get(id);
		const sport = this.loads(t);
		if (!t || !sport) return false;
		if (t.armed) {
			this.disarm(t);
			this.hub?.dispatch({ type: 'startSport', sport });
		} else {
			t.armed = setTimeout(() => { this.disarm(t); this.draw(t); }, CONFIRM_MS);
		}
		this.draw(t);
		return true;
	}

	private loads(t: Tracked | undefined): Sport | null {
		return t && this.hub ? sportToLoad(t.kind, t.settings, this.hub.getState().sport) : null;
	}

	private disarm(t: Tracked | undefined): void {
		clearTimeout(t?.armed);
		if (t) t.armed = undefined;
	}

	untrack(id: string): void {
		this.disarm(this.keys.get(id));
		this.keys.delete(id);
	}

	redrawAll(): void {
		for (const t of this.keys.values()) this.draw(t);
	}

	// once a second, only keys with a time on them change on their own
	private tick(): void {
		if (!this.hub || this.hub.getState().clock.runningSince === null) return;
		for (const t of this.keys.values()) if (TIMED.has(t.kind)) this.draw(t);
	}

	private spec(t: Tracked): KeySpec | null {
		if (this.failed) return this.failed;
		if (t.armed && this.loads(t)) return CONFIRM;
		return this.hub ? keySpecFor(t.kind, t.settings, this.hub.getState(), Date.now()) : null;
	}

	// bad settings on one key must never stop the others
	private render(t: Tracked): string | null {
		try {
			const spec = this.spec(t);
			return spec ? renderKeySvg(spec) : null;
		} catch (err) {
			this.log('scorebug: key render failed', err);
			return renderKeySvg({ bg: '#1b1c20', fg: '#ffffff', top: t.kind.toUpperCase(), main: '?' });
		}
	}

	private draw(t: Tracked | undefined): void {
		if (!t) return;
		const svg = this.render(t);
		if (!svg || svg === t.last) return;
		t.last = svg;
		t.action.setImage(svg).catch((err: unknown) => {
			t.last = '';
			this.log('scorebug: setImage failed', err);
		});
	}
}
