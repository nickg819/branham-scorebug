// Builds the backup app: a single executable (Node's single executable application) with the scorebug's static
// files beside it, zipped for download. Windows builds on Windows; the Mac build needs a Mac (codesign, lipo, ditto)
// and makes one app for Apple silicon and Intel. Run `npm run build` first.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';
import { inject } from 'postject';

const APP = 'Branham Scorebug Backup';
const FUSE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';
const OUT = path.resolve('dist/backup');
const DIR = path.join(OUT, APP);
const BLOB = path.join(OUT, 'sea.blob');
const MAIN = path.resolve('dist/standalone/app.cjs');
const STATIC = path.resolve('com.branham.scorebug.sdPlugin/static');

const README = `Branham Scorebug Backup

Use this only when the Stream Deck app will not run. It runs the same scorebug and
control panel, at the same addresses, from the same game pack folder.

1. Quit the Stream Deck app if it is open.
2. Open "${APP}". A window opens with the addresses, and the control panel opens
   in your browser.
3. In OBS, the Scorebug browser source keeps working as it is:
   http://127.0.0.1:41530/bug
4. Run the game from the control panel: http://127.0.0.1:41530/control
5. Leave the window open during the game. Close it to stop the scorebug.

Keep the static folder next to the app.
`;

function blob() {
	if (!existsSync(MAIN)) throw new Error('dist/standalone/app.cjs is missing: run npm run build first');
	const cfg = path.join(OUT, 'sea-config.json');
	writeFileSync(cfg, JSON.stringify({ main: MAIN, output: BLOB, disableExperimentalSEAWarning: true, useSnapshot: false, useCodeCache: false }));
	execFileSync(process.execPath, ['--experimental-sea-config', cfg], { stdio: 'inherit' });
	return readFileSync(BLOB);
}

function layout() {
	rmSync(OUT, { recursive: true, force: true });
	mkdirSync(DIR, { recursive: true });
	cpSync(STATIC, path.join(DIR, 'static'), { recursive: true });
	writeFileSync(path.join(DIR, 'Read me.txt'), README);
}

// every file under dir, keyed by its path inside the zip
function filesUnder(dir, prefix) {
	const out = {};
	for (const name of readdirSync(dir)) {
		const full = path.join(dir, name);
		const key = `${prefix}/${name}`;
		if (statSync(full).isDirectory()) Object.assign(out, filesUnder(full, key));
		else out[key] = readFileSync(full);
	}
	return out;
}

// signtool comes with the Windows SDK (on GitHub's Windows runners too); without it the old signature stays, broken
function signtool() {
	const root = 'C:/Program Files (x86)/Windows Kits/10/bin';
	if (!existsSync(root)) return null;
	const sdk = readdirSync(root).filter((v) => existsSync(`${root}/${v}/x64/signtool.exe`)).sort().pop();
	return sdk ? `${root}/${sdk}/x64/signtool.exe` : null;
}

async function windows(data) {
	const exe = path.join(DIR, `${APP}.exe`);
	cpSync(process.execPath, exe);
	const tool = signtool();
	if (tool) execFileSync(tool, ['remove', '/s', exe], { stdio: 'ignore' });
	await inject(exe, 'NODE_SEA_BLOB', data, { sentinelFuse: FUSE });
	writeFileSync(path.join(OUT, 'Branham-Scorebug-Backup-Windows.zip'), zipSync(filesUnder(DIR, APP)));
}

// the official Node for one Mac chip, checked against nodejs.org's published checksums
async function macNode(arch, sums) {
	const name = `node-${process.version}-darwin-${arch}.tar.gz`;
	const res = await fetch(`https://nodejs.org/dist/${process.version}/${name}`);
	if (!res.ok) throw new Error(`download ${name}: ${res.status}`);
	const tgz = Buffer.from(await res.arrayBuffer());
	const want = sums.split('\n').find((l) => l.endsWith(`  ${name}`))?.split(' ')[0];
	if (createHash('sha256').update(tgz).digest('hex') !== want) throw new Error(`${name} does not match its checksum`);
	const dir = path.join(OUT, arch);
	mkdirSync(dir);
	writeFileSync(path.join(dir, name), tgz);
	execFileSync('tar', ['-xzf', name, '--strip-components=2', `node-${process.version}-darwin-${arch}/bin/node`], { cwd: dir });
	return path.join(dir, 'node');
}

async function mac(data) {
	const sums = await (await fetch(`https://nodejs.org/dist/${process.version}/SHASUMS256.txt`)).text();
	const bins = [];
	for (const arch of ['arm64', 'x64']) {
		const bin = await macNode(arch, sums);
		execFileSync('codesign', ['--remove-signature', bin]);
		await inject(bin, 'NODE_SEA_BLOB', data, { sentinelFuse: FUSE, machoSegmentName: 'NODE_SEA' });
		bins.push(bin);
	}
	const app = path.join(DIR, APP);
	execFileSync('lipo', ['-create', '-output', app, ...bins]);
	execFileSync('codesign', ['--sign', '-', app]);
	chmodSync(app, 0o755);
	execFileSync('ditto', ['-c', '-k', '--keepParent', DIR, path.join(OUT, 'Branham-Scorebug-Backup-Mac.zip')]);
}

layout();
const data = blob();
if (process.platform === 'win32') await windows(data);
else if (process.platform === 'darwin') await mac(data);
else throw new Error(`no backup app build for ${process.platform}`);
console.log(`backup app: ${readdirSync(OUT).filter((f) => f.endsWith('.zip')).join(', ')}`);
