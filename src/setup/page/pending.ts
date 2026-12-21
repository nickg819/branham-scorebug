// logo work still running; the download waits for it, so a pack never holds the last school's logo
export class Pending {
	private readonly jobs = new Set<Promise<boolean>>();

	get busy(): boolean {
		return this.jobs.size > 0;
	}

	// a job says whether it worked; a rejected one counts as failed
	track(job: Promise<boolean>): Promise<boolean> {
		const safe = job.catch(() => false);
		this.jobs.add(safe);
		void safe.then(() => this.jobs.delete(safe));
		return safe;
	}

	// false when any job failed; also waits for jobs added meanwhile
	async settled(): Promise<boolean> {
		let ok = true;
		while (this.jobs.size) ok = (await Promise.all(this.jobs)).every(Boolean) && ok;
		return ok;
	}
}

export const logoJobs = new Pending();

const FETCH_MS = 15_000;

export async function fetchImage(url: string): Promise<Response> {
	const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_MS) });
	if (!res.ok) throw new Error(`${res.status}`);
	return res;
}
