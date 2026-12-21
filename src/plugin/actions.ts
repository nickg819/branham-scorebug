import { action, SingletonAction, type DidReceiveSettingsEvent, type KeyDownEvent, type WillAppearEvent, type WillDisappearEvent } from '@elgato/streamdeck';
import { pressKey, type KeyKind, type KeySettings } from './keys';
import type { LiveKeys } from './live';

const ID = 'com.branham.scorebug';

// set once by plugin.ts before the actions register
let live: LiveKeys | null = null;
export function useLive(l: LiveKeys): void {
	live = l;
}

abstract class KeyBase extends SingletonAction<KeySettings> {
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
			const hub = live?.getHub();
			if (hub && pressKey(hub, this.kind, ev.payload.settings)) return;
		} catch (err) {
			live?.log('scorebug: key press failed', err);
		}
		await ev.action.showAlert().catch((err: unknown) => live?.log('scorebug: showAlert failed', err));
	}
}

@action({ UUID: `${ID}.score` })
export class ScoreAction extends KeyBase { protected readonly kind = 'score'; }

@action({ UUID: `${ID}.foul` })
export class FoulAction extends KeyBase { protected readonly kind = 'foul'; }

@action({ UUID: `${ID}.timeout` })
export class TimeoutAction extends KeyBase { protected readonly kind = 'timeout'; }

@action({ UUID: `${ID}.clock` })
export class ClockAction extends KeyBase { protected readonly kind = 'clock'; }

@action({ UUID: `${ID}.period` })
export class PeriodAction extends KeyBase { protected readonly kind = 'period'; }

@action({ UUID: `${ID}.visibility` })
export class VisibilityAction extends KeyBase { protected readonly kind = 'visibility'; }

@action({ UUID: `${ID}.note` })
export class NoteAction extends KeyBase { protected readonly kind = 'note'; }

@action({ UUID: `${ID}.doublefoul` })
export class DoubleFoulAction extends KeyBase { protected readonly kind = 'doubleFoul'; }

@action({ UUID: `${ID}.card` })
export class CardAction extends KeyBase { protected readonly kind = 'card'; }

@action({ UUID: `${ID}.pk` })
export class PkAction extends KeyBase { protected readonly kind = 'pk'; }

@action({ UUID: `${ID}.final` })
export class FinalAction extends KeyBase { protected readonly kind = 'final'; }

@action({ UUID: `${ID}.clockadjust` })
export class ClockAdjustAction extends KeyBase { protected readonly kind = 'clockAdjust'; }
