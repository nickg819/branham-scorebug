// serializes saves (they share one tmp file); a failed save stays dirty for the next flush
export interface SaveQueue {
	request(): Promise<void>;
	flushIfDirty(): void;
	drain(): Promise<void>;
}

type Log = (msg: string, err?: unknown) => void;

interface QueueState {
	inflight: Promise<void> | null;
	dirty: boolean;
}

async function saveWhileDirty(q: QueueState, run: () => Promise<void>, log: Log): Promise<void> {
	while (q.dirty) {
		q.dirty = false;
		try {
			await run();
		} catch (err) {
			q.dirty = true;
			log('scorebug: save failed, will retry', err);
			return;
		}
	}
}

export function createSaveQueue(run: () => Promise<void>, log: Log): SaveQueue {
	const q: QueueState = { inflight: null, dirty: false };
	const request = (): Promise<void> => {
		q.dirty = true;
		if (!q.inflight) q.inflight = saveWhileDirty(q, run, log).finally(() => { q.inflight = null; });
		return q.inflight;
	};
	return {
		request,
		flushIfDirty() { if (q.dirty && !q.inflight) void request(); },
		async drain() {
			if (q.inflight) await q.inflight;
			await request();
		},
	};
}
