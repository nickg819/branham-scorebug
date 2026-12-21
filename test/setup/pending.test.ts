import { describe, expect, it } from 'vitest';
import { Pending } from '../../src/setup/page/pending';

const later = (ok: boolean, ms: number): Promise<boolean> => new Promise((r) => setTimeout(() => r(ok), ms));

describe('Pending', () => {
	it('is busy until every job is done', async () => {
		const p = new Pending();
		expect(p.busy).toBe(false);
		void p.track(later(true, 5));
		void p.track(later(true, 15));
		expect(p.busy).toBe(true);
		expect(await p.settled()).toBe(true);
		expect(p.busy).toBe(false);
	});

	it('waits for a job that starts while it is waiting', async () => {
		const p = new Pending();
		let done = false;
		void p.track(later(true, 5).then((ok) => {
			void p.track(later(true, 15).then((v) => { done = true; return v; }));
			return ok;
		}));
		await p.settled();
		expect(done).toBe(true);
	});

	it.each([['a failed', () => later(false, 5)], ['a rejected', () => Promise.reject(new Error('offline'))]])('reports %s job once, then starts clean', async (_n, job) => {
		const p = new Pending();
		void p.track(job());
		void p.track(later(true, 10));
		expect(await p.settled()).toBe(false);
		expect(await p.settled()).toBe(true);
	});
});
