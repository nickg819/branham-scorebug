import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connect } from '../../src/web/client';

type Source = { onmessage?: (e: { data: string }) => void; onerror?: () => void; close(): void };
let sources: Source[];
const reload = vi.fn();
const state = (build: string): { data: string } => ({ data: JSON.stringify({ kind: 'state', state: {}, meta: { serverNow: 0, build } }) });

beforeEach(() => {
	sources = [];
	reload.mockClear();
	vi.stubGlobal('EventSource', class { constructor() { sources.push(this as unknown as Source); } close(): void {} });
	vi.stubGlobal('window', { setTimeout: (fn: () => void) => fn(), location: { reload } });
});
afterEach(() => vi.unstubAllGlobals());

// the hub goes away and comes back, as in an update
const restart = (): void => sources[sources.length - 1].onerror?.();
const send = (build: string): void => sources[sources.length - 1].onmessage?.(state(build));

describe('an open page after the hub restarts', () => {
	it('reloads when the pages were updated, and draws nothing with the old code', () => {
		const seen = vi.fn();
		connect(seen);
		send('aaa');
		restart();
		send('bbb');
		expect(reload).toHaveBeenCalledTimes(1);
		expect(seen).toHaveBeenCalledTimes(1);
	});
	it('stays up when nothing changed', () => {
		const seen = vi.fn();
		connect(seen);
		send('aaa');
		send('aaa');
		restart();
		send('aaa');
		expect(reload).not.toHaveBeenCalled();
		expect(seen).toHaveBeenCalledTimes(3);
	});
	it('stays up when the hub cannot name its version', () => {
		connect(() => {});
		send('aaa');
		restart();
		send('');
		expect(reload).not.toHaveBeenCalled();
	});
});
