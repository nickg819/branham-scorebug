import { describe, expect, it, vi } from 'vitest';
import type { KeyAction } from '@elgato/streamdeck';
import type { Hub } from '../../src/hub/server';
import { BRANHAM, NFHS } from '../../src/shared/constants';
import { freshGame } from '../../src/shared/rules';
import type { GameState } from '../../src/shared/types';
import type { KeyKind, KeySettings } from '../../src/plugin/keys';
import { LiveKeys } from '../../src/plugin/live';

const away = { name: 'V', short: 'VIS', color: '#802020', dark: '#400', accent: '#fff', logo: null };

function fakeKey(id: string): { action: KeyAction<KeySettings>; images: string[] } {
	const images: string[] = [];
	const action = { id, setImage: (svg: string) => { images.push(svg); return Promise.resolve(); } } as unknown as KeyAction<KeySettings>;
	return { action, images };
}

const fakeHub = (s: GameState): Hub => ({ onChange: () => undefined, getState: () => s }) as unknown as Hub;

describe('LiveKeys', () => {
	it('bad settings on one key do not stop the others', () => {
		const logs: string[] = [];
		const live = new LiveKeys((m) => logs.push(m));
		const s = freshGame(NFHS, { home: BRANHAM, away }, 'b');
		(live as unknown as { hub: Hub }).hub = fakeHub(s);
		const specs: [string, KeyKind, KeySettings][] = [
			['a', 'score', { team: 'bogus' as unknown as 'home' }],
			['b', 'note', { text: 123 as unknown as string }],
			['c', 'score', { team: 'home', delta: 1 }],
			['d', 'clock', {}],
		];
		const keys = specs.map(([id, kind, set]) => ({ ...fakeKey(id), kind, set }));
		expect(() => keys.forEach((k) => live.track(k.action, k.kind, k.set))).not.toThrow();
		expect(() => live.redrawAll()).not.toThrow();
		expect(keys[2].images.length).toBe(1);
		expect(keys[3].images.length).toBe(1);
	});

	it('resends after a failed setImage', async () => {
		const live = new LiveKeys(() => undefined);
		const s = freshGame(NFHS, { home: BRANHAM, away }, 'b');
		(live as unknown as { hub: Hub }).hub = fakeHub(s);
		let calls = 0;
		const action = { id: 'x', setImage: () => (++calls === 1 ? Promise.reject(new Error('x')) : Promise.resolve()) } as unknown as KeyAction<KeySettings>;
		live.track(action, 'clock', {});
		await Promise.resolve();
		await Promise.resolve();
		live.redrawAll();
		expect(calls).toBe(2);
	});

	it('shows PORT BUSY only when the port is taken, else HUB ERROR', () => {
		const shown = (err: unknown): string => {
			const live = new LiveKeys(() => undefined);
			const k = fakeKey('k');
			live.track(k.action, 'clock', {});
			live.markFailed(err);
			return decodeURIComponent(k.images.at(-1) ?? '');
		};
		expect(shown(Object.assign(new Error('x'), { code: 'EADDRINUSE' }))).toContain('>BUSY<');
		const other = shown(new TypeError('bad state'));
		expect(other).toContain('>ERROR<');
		expect(other).not.toContain('BUSY');
	});
});

describe('the load key', () => {
	const setup = (settings: KeySettings = { sport: 'baseball' }) => {
		const live = new LiveKeys(() => undefined);
		const sent: unknown[] = [];
		const hub = { ...fakeHub(freshGame(NFHS, { home: BRANHAM, away }, 'b')), dispatch: (a: unknown) => { sent.push(a); } };
		(live as unknown as { hub: Hub }).hub = hub as Hub;
		const k = fakeKey('p');
		live.track(k.action, 'period', settings);
		return { live, sent, face: () => decodeURIComponent(k.images.at(-1) ?? '') };
	};
	it('asks on the first press and loads the sport on the second', () => {
		const { live, sent, face } = setup();
		expect(face()).toContain('>LOAD A<');
		expect(live.pressLoad('p')).toBe(true);
		expect(face()).toContain('>PRESS AGAIN<');
		expect(sent).toEqual([]);
		expect(live.pressLoad('p')).toBe(true);
		expect(sent).toEqual([{ type: 'startSport', sport: 'baseball' }]);
		expect(face()).toContain('>LOAD A<');
	});
	it('stops asking after five seconds', () => {
		vi.useFakeTimers();
		try {
			const { live, sent, face } = setup();
			live.pressLoad('p');
			vi.advanceTimersByTime(5001);
			expect(face()).toContain('>LOAD A<');
			live.pressLoad('p');
			expect(sent).toEqual([]);
		} finally { vi.useRealTimers(); }
	});
	it('leaves every other key press alone', () => {
		expect(setup({ sport: 'basketball' }).live.pressLoad('p')).toBe(false);
		expect(setup({ sport: 'baseball', step: '-1' }).live.pressLoad('p')).toBe(false);
		expect(setup({}).live.pressLoad('p')).toBe(false);
	});
});
