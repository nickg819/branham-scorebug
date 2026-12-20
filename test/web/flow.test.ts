import { describe, it, expect } from 'vitest';
import { PageFlow, reconcile } from '../../src/web/bug/flow';
import { parseMessage } from '../../src/web/client';
import { isHubPath } from '../../src/web/bug/markup';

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

describe('isHubPath', () => {
	it('allows hub paths only', () => {
		expect(isHubPath('/logos/away.png')).toBe(true);
		expect(isHubPath('https://example.com/logo.png')).toBe(false);
		expect(isHubPath('//example.com/logo.png')).toBe(false);
		expect(isHubPath('/\\example.com/logo.png')).toBe(false);
		expect(isHubPath('data:image/png;base64,AAAA')).toBe(false);
		expect(isHubPath('logos/away.png')).toBe(false);
	});
});
