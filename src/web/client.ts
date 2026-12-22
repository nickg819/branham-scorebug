import type { Action, HubMessage } from '../shared/types';

export interface Client {
	post(a: Action): Promise<void>;
	now(): number;
}

const RETRY_MS = 1000;

// one SSE data line -> a hub message, or null when it is not one
export function parseMessage(data: string): HubMessage | null {
	try {
		const m: unknown = JSON.parse(data);
		const kind = typeof m === 'object' && m !== null ? (m as { kind?: unknown }).kind : undefined;
		return kind === 'state' || kind === 'event' ? (m as HubMessage) : null;
	} catch {
		return null;
	}
}

async function post(a: Action): Promise<void> {
	try {
		const res = await fetch('/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) });
		if (!res.ok) console.error(`scorebug: action ${a.type} failed (${res.status})`);
	} catch (err) {
		console.error(`scorebug: action ${a.type} failed`, err);
	}
}

// SSE to the hub, retried every second while it is down; onStatus(false) when the stream drops.
// A page still open after an update has the old code, so it reloads when the hub names another build
export function connect(onMessage: (m: HubMessage) => void, onStatus?: (up: boolean) => void): Client {
	let offset = 0;
	let build = '';
	const open = (): void => {
		const es = new EventSource('/events');
		es.onmessage = (e: MessageEvent<string>) => {
			const m = parseMessage(e.data);
			if (!m) return;
			if (m.kind === 'state') {
				if (build && m.meta.build && m.meta.build !== build) return window.location.reload();
				build = m.meta.build || build;
				offset = m.meta.serverNow - Date.now();
			}
			onMessage(m);
		};
		es.onopen = () => onStatus?.(true);
		es.onerror = () => {
			es.close();
			onStatus?.(false);
			window.setTimeout(open, RETRY_MS);
		};
	};
	open();
	return { post, now: () => Date.now() + offset };
}
