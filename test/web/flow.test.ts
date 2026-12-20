import { describe, it, expect } from 'vitest';
import { PageFlow, reconcile } from '../../src/web/bug/flow';
import { parseMessage } from '../../src/web/client';
import { isLogoUrl } from '../../src/web/bug/markup';

describe('PageFlow', () => {
	it('enters on the first state only', () => {
		const f = new PageFlow();
		expect(f.state().first).toBe(true);
		expect(f.state().first).toBe(false);
		expect(f.state().first).toBe(false);
	});

	it('drops events that arrive before the first state', () => {
		const f = new PageFlow();
		f.event({ type: 'enter' });
		expect(f.state().events).toEqual([]);
	});

	it('hands events to the state that follows them, once', () => {
		const f = new PageFlow();
		f.state();
		f.event({ type: 'scored', team: 'home', from: 0, to: 2 });
		f.event({ type: 'fouled', team: 'away' });
		expect(f.state().events).toEqual([{ type: 'scored', team: 'home', from: 0, to: 2 }, { type: 'fouled', team: 'away' }]);
		expect(f.state().events).toEqual([]);
	});

	it('clears pending events when the stream drops, so a stale enter never replays', () => {
		const f = new PageFlow();
		f.state();
		f.event({ type: 'enter' });
		f.drop();
		const next = f.state();
		expect(next).toEqual({ first: false, events: [] });
	});
});

describe('reconcile', () => {
	it('enters or exits only on a mismatch', () => {
		expect(reconcile(true, false)).toBe('enter');
		expect(reconcile(false, true)).toBe('exit');
		expect(reconcile(true, true)).toBeNull();
		expect(reconcile(false, false)).toBeNull();
	});
});

describe('parseMessage', () => {
	it('accepts state and event messages', () => {
		expect(parseMessage('{"kind":"event","event":{"type":"enter"}}')).toEqual({ kind: 'event', event: { type: 'enter' } });
		expect(parseMessage('{"kind":"state","state":{},"meta":{"serverNow":1}}')?.kind).toBe('state');
	});

	it('rejects bad JSON and other shapes', () => {
		expect(parseMessage('not json')).toBeNull();
		expect(parseMessage('null')).toBeNull();
		expect(parseMessage('[]')).toBeNull();
		expect(parseMessage('{"kind":"other"}')).toBeNull();
	});
});

describe('isLogoUrl', () => {
	it('allows hub paths and local blob or data images only', () => {
		expect(isLogoUrl('/logos/away.png')).toBe(true);
		expect(isLogoUrl('blob:http://127.0.0.1:8790/0b6f3c2e-1d2a-4f5b-9c1e-2a3b4c5d6e7f')).toBe(true);
		expect(isLogoUrl('data:image/png;base64,AAAA')).toBe(true);
		expect(isLogoUrl('https://example.com/logo.png')).toBe(false);
		expect(isLogoUrl('http://example.com/logo.png')).toBe(false);
		expect(isLogoUrl('//example.com/logo.png')).toBe(false);
		expect(isLogoUrl('/\\example.com/logo.png')).toBe(false);
		expect(isLogoUrl('data:text/html,<b>x</b>')).toBe(false);
		expect(isLogoUrl('logos/away.png')).toBe(false);
	});

	it('rejects tabs and line breaks, which URL parsing strips', () => {
		expect(isLogoUrl('/\t/example.com/logo.png')).toBe(false);
		expect(isLogoUrl('/logos/away.png\n')).toBe(false);
		expect(isLogoUrl('/\r/example.com/logo.png')).toBe(false);
	});
});
