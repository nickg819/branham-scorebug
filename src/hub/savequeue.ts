// serializes saves (they share one tmp file); a failed save stays dirty for the next flush
export interface SaveQueue {
	request(): Promise<void>;
	flushIfDirty(): void;
	drain(): Promise<void>;
}

export function createSaveQueue(run: () => Promise<void>, log: (msg: string, err?: unknown) => void): SaveQueue {
	let inflight: Promise<void> | null = null;
	let dirty = false;

	async function loop(): Promise<void> {
		while (dirty) {
			dirty = false;
			try {
				await run();
			} catch (err) {
				dirty = true;
				log('scorebug: save failed, will retry', err);
				return;
			}
		}
	}

	function request(): Promise<void> {
		dirty = true;
		if (!inflight) inflight = loop().finally(() => { inflight = null; });
		return inflight;
	}

	return {
		request,
		flushIfDirty() { if (dirty && !inflight) void request(); },
		async drain() {
			if (inflight) await inflight;
			await request();
		},
	};
}
