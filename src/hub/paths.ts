import path from 'node:path';

const APP = 'Branham Scorebug';

// win32 and posix variants are chosen explicitly so tests run on any OS
export function dataDir(platform: NodeJS.Platform, home: string, env: NodeJS.ProcessEnv): string {
	if (platform === 'win32') {
		const base = env.APPDATA || path.win32.join(home, 'AppData', 'Roaming');
		return path.win32.join(base, APP);
	}
	if (platform === 'darwin') return path.posix.join(home, 'Library', 'Application Support', APP);
	return path.posix.join(env.XDG_CONFIG_HOME || path.posix.join(home, '.config'), APP);
}

// a drive letter or backslash in home means a Windows path
export function packDir(home: string): string {
	const win = /^[A-Za-z]:/.test(home) || home.includes('\\');
	return (win ? path.win32 : path.posix).join(home, 'Documents', `${APP} Game`);
}
