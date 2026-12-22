import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pageBuild } from '../../src/hub/build';
import { createHub } from '../../src/hub/server';
import type { HubMeta } from '../../src/shared/types';

let tmp: string;
beforeEach(async () => {
	tmp = await mkdtemp(path.join(os.tmpdir(), 'build-'));
	await mkdir(path.join(tmp, 'js'));
	await writeFile(path.join(tmp, 'bug.html'), '<p>');
	await writeFile(path.join(tmp, 'js', 'bug.js'), 'one');
});
afterEach(() => rm(tmp, { recursive: true, force: true }));

describe('pageBuild', () => {
	it('stays the same until a page, style or script changes', async () => {
		const first = await pageBuild(tmp);
		expect(first).toMatch(/^[0-9a-f]{12}$/);
		expect(await pageBuild(tmp)).toBe(first);
		await writeFile(path.join(tmp, 'js', 'bug.js'), 'two');
		const second = await pageBuild(tmp);
		expect(second).not.toBe(first);
		await writeFile(path.join(tmp, 'bug.css'), 'b{}');
		expect(await pageBuild(tmp)).not.toBe(second);
	});
	it('is empty when there are no pages', async () => {
		expect(await pageBuild(path.join(tmp, 'missing'))).toBe('');
	});
	it('goes out with every state the hub sends', async () => {
		const hub = createHub({ dataDir: path.join(tmp, 'data'), packDir: path.join(tmp, 'pack'), staticDir: tmp, port: 0, log: () => {} });
		let meta: HubMeta | null = null;
		hub.onChange((_s, m) => { meta = m; });
		await hub.start();
		hub.dispatch({ type: 'score', team: 'home', delta: 2 });
		await hub.stop();
		expect((meta as HubMeta | null)?.build).toBe(await pageBuild(tmp));
	});
});
