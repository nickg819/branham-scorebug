import type { IncomingMessage, ServerResponse } from 'node:http';
import type { HubMessage } from '../shared/types';

export interface Broker {
	add(req: IncomingMessage, res: ServerResponse, first: HubMessage): void;
	broadcast(m: HubMessage): void;
	ping(): void;
	closeAll(): void;
	size(): number;
}

const write = (res: ServerResponse, m: HubMessage) => res.write(`data: ${JSON.stringify(m)}\n\n`);

export function createBroker(): Broker {
	const clients = new Set<ServerResponse>();
	const drop = (res: ServerResponse) => () => void clients.delete(res);
	return {
		add(req, res, first) {
			res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
			clients.add(res);
			req.on('close', drop(res));
			res.on('close', drop(res));
			res.on('error', drop(res));
			write(res, first);
		},
		broadcast: (m) => clients.forEach((c) => write(c, m)),
		ping: () => clients.forEach((c) => c.write(':\n\n')),
		closeAll() {
			clients.forEach((c) => c.end());
			clients.clear();
		},
		size: () => clients.size,
	};
}
