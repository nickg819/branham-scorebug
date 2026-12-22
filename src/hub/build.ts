import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const PAGE_FILE = /\.(html|css|js)$/;

async function pageFiles(dir: string): Promise<string[]> {
	const names = await readdir(dir).catch(() => []);
	return names.filter((n) => PAGE_FILE.test(n)).sort().map((n) => path.join(dir, n));
}

// names the version of the bug and control pages by their content, so an open page can tell when an update
// replaced it; a restart with the same files gives the same name. '' when there are no pages to read
export async function pageBuild(staticDir: string): Promise<string> {
	const files = [...await pageFiles(staticDir), ...await pageFiles(path.join(staticDir, 'js'))];
	if (!files.length) return '';
	const hash = createHash('sha256');
	for (const body of await Promise.all(files.map((f) => readFile(f)))) hash.update(body).update('\0');
	return hash.digest('hex').slice(0, 12);
}
