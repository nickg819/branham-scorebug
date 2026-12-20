import type { IncomingMessage } from 'node:http';

// blocks DNS rebinding (Host) and cross-site posts (Origin); returns an error status or null
export function guardRequest(req: IncomingMessage, port: number): 403 | null {
	const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
	if (!hosts.includes(req.headers.host ?? '')) return 403;
	const origin = req.headers.origin;
	if (origin !== undefined && !hosts.some((h) => origin === `http://${h}`)) return 403;
	return null;
}

export function isJson(req: IncomingMessage): boolean {
	const type = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
	return type === 'application/json';
}
