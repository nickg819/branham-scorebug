import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../..');
const PLUGIN = path.join(ROOT, 'com.branham.scorebug.sdPlugin');
const manifest = JSON.parse(readFileSync(path.join(PLUGIN, 'manifest.json'), 'utf8')) as {
	UUID: string; Icon: string; CategoryIcon: string;
	Actions: Array<{ UUID: string; Icon: string; PropertyInspectorPath?: string; States: Array<{ Image: string }> }>;
};

// every UUID an @action decorator names; ${ID} is the plugin UUID
function decorated(): string[] {
	const dir = path.join(ROOT, 'src/plugin');
	const found: string[] = [];
	for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts'))) {
		const src = readFileSync(path.join(dir, f), 'utf8');
		for (const m of src.matchAll(/@action\(\{\s*UUID:\s*[`'"]([^`'"]+)[`'"]/g)) found.push(m[1].replace('${ID}', manifest.UUID));
	}
	return found;
}

const hasIcon = (base: string): boolean => existsSync(path.join(PLUGIN, `${base}.png`)) && existsSync(path.join(PLUGIN, `${base}@2x.png`));

describe('manifest', () => {
	const uuids = manifest.Actions.map((a) => a.UUID);
	it('has unique action UUIDs', () => {
		expect(new Set(uuids).size).toBe(uuids.length);
	});
	it('matches the @action decorators both ways', () => {
		const code = decorated();
		expect(new Set(code).size).toBe(code.length);
		expect(code.filter((u) => !uuids.includes(u))).toEqual([]);
		expect(uuids.filter((u) => !code.includes(u))).toEqual([]);
	});
	it('has both sizes of every icon', () => {
		const icons = [manifest.Icon, manifest.CategoryIcon, ...manifest.Actions.flatMap((a) => [a.Icon, ...a.States.map((s) => s.Image)])];
		expect(icons.filter((i) => !hasIcon(i))).toEqual([]);
	});
	it('points every inspector at a file that exists', () => {
		const missing = manifest.Actions.filter((a) => a.PropertyInspectorPath && !existsSync(path.join(PLUGIN, a.PropertyInspectorPath)));
		expect(missing).toEqual([]);
	});
});
