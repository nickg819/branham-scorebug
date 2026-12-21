import { SingletonAction, type DidReceiveSettingsEvent, type KeyDownEvent, type WillAppearEvent, type WillDisappearEvent } from '@elgato/streamdeck';
import { pressKey, type KeyKind, type KeySettings } from './keys';
import type { LiveKeys } from './live';

export const ID = 'com.branham.scorebug';

// set once by plugin.ts before the actions register
let live: LiveKeys | null = null;
export function useLive(l: LiveKeys): void {
	live = l;
}

export abstract class KeyBase extends SingletonAction<KeySettings> {
	protected abstract readonly kind: KeyKind;

	override onWillAppear(ev: WillAppearEvent<KeySettings>): void {
		if (ev.action.isKey()) live?.track(ev.action, this.kind, ev.payload.settings);
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<KeySettings>): void {
		if (ev.action.isKey()) live?.track(ev.action, this.kind, ev.payload.settings);
	}

	override onWillDisappear(ev: WillDisappearEvent<KeySettings>): void {
		live?.untrack(ev.action.id);
	}

	// keyDown only: one physical press is one dispatch
	override async onKeyDown(ev: KeyDownEvent<KeySettings>): Promise<void> {
		try {
			if (live?.pressLoad(ev.action.id)) return;
			const hub = live?.getHub();
			if (hub && pressKey(hub, this.kind, ev.payload.settings)) return;
		} catch (err) {
			live?.log('scorebug: key press failed', err);
		}
		await ev.action.showAlert().catch((err: unknown) => live?.log('scorebug: showAlert failed', err));
	}
}
