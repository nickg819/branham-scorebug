import { mkdir, mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHub } from '../src/hub/server';
import { HUB_PORT } from '../src/shared/constants';

// dev hub: temp data dir (or HUB_DATA, kept across restarts), the real plugin static folder
const port = Number(process.env.HUB_PORT) || HUB_PORT;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const kept = process.env.HUB_DATA || undefined;
if (kept) await mkdir(kept, { recursive: true });
const dataDir = kept ?? await mkdtemp(path.join(os.tmpdir(), 'scorebug-dev-'));
const hub = createHub({
	dataDir,
	packDir: path.join(dataDir, 'pack'),
	staticDir: path.join(root, 'com.branham.scorebug.sdPlugin', 'static'),
	port,
});
const bound = await hub.start();
console.log(`dev hub on http://127.0.0.1:${bound}/bug and /control (data: ${dataDir})`);
process.on('SIGINT', () => void hub.stop().then(() => process.exit(0)));
