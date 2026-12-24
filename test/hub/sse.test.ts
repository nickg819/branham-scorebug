import { EventEmitter } from 'node:events';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, expect, it } from 'vitest';
import { createBroker } from '../../src/hub/sse';
import { packToGame, DEFAULT_PACK } from '../../src/shared/gamepack';
import type { HubMessage } from '../../src/shared/types';

class FakeRes extends EventEmitter {
	chunks: string[] = [];
	writeHead() { return this; }
	write(c: string) { this.chunks.push(c); return true; }
	end() { this.emit('close'); }
}

const first: HubMessage = { kind: 'state', state: packToGame(DEFAULT_PACK), meta: { serverNow: 1, pendingPack: null, pendingSport: null, packErrors: [], layouts: {}, build: '' } };
const join = (b: ReturnType<typeof createBroker>) => {
	const req = new EventEmitter();
	const res = new FakeRes();
	b.add(req as unknown as IncomingMessage, res as unknown as ServerResponse, first);
	return { req, res };
};

describe('broker', () => {
	it('sends the first message and broadcasts to clients', () => {
		const b = createBroker();
		const { res } = join(b);
		b.broadcast({ kind: 'event', event: { type: 'enter' } });
		expect(res.chunks).toHaveLength(2);
		expect(res.chunks[1].startsWith('data: ')).toBe(true);
	});

	it('drops a client on req close, res close, or res error', () => {
		const b = createBroker();
		const a = join(b);
		const c = join(b);
		const d = join(b);
		expect(b.size()).toBe(3);
		a.req.emit('close');
		c.res.emit('close');
		d.res.emit('error', new Error('reset'));
		expect(b.size()).toBe(0);
	});

	it('pings and closes all', () => {
		const b = createBroker();
		const { res } = join(b);
		b.ping();
		expect(res.chunks[1]).toBe(':\n\n');
		b.closeAll();
		expect(b.size()).toBe(0);
	});
});
