import { readFile } from 'node:fs/promises';
import type { ServerResponse } from 'node:http';
import path from 'node:path';

const TYPES: Record<string, string> = {
	'.html': 'text/html; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.png': 'image/png',
	'.webp': 'image/webp',
	'.woff2': 'font/woff2',
	'.json': 'application/json',
	'.svg': 'image/svg+xml',
};

export function send(res: ServerResponse, status: number, body: string, type = 'text/plain; charset=utf-8', noStore = false): void {
	const headers: Record<string, string> = { 'Content-Type': type };
	if (noStore) headers['Cache-Control'] = 'no-store';
	res.writeHead(status, headers);
	res.end(body);
}

// reads a file and sends it; false when it cannot be read
export async function sendFile(res: ServerResponse, file: string, noStore = false): Promise<boolean> {
	try {
		const body = await readFile(file);
		const type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
		const headers: Record<string, string> = { 'Content-Type': type };
		if (noStore) headers['Cache-Control'] = 'no-store';
		res.writeHead(200, headers);
		res.end(body);
		return true;
	} catch {
		return false;
	}
}

// resolves rel under root, or null when it would escape
export function safeJoin(root: string, rel: string): string | null {
	let decoded: string;
	try {
		decoded = decodeURIComponent(rel);
	} catch {
		return null;
	}
	const base = path.resolve(root);
	const full = path.resolve(base, decoded);
	return full.startsWith(base + path.sep) ? full : null;
}
