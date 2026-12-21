import { describe, expect, it } from 'vitest';
import type { GameState, Sport } from '../../src/shared/types';
import { profileFor, sportWatcher, switchDevices } from '../../src/plugin/profiles';

const st = (sport: Sport): GameState => ({ sport }) as unknown as GameState;

function run(...sports: Sport[]): Sport[] {
	const fired: Sport[] = [];
	const watch = sportWatcher((s) => fired.push(s));
	for (const s of sports) watch(st(s));
	return fired;
}

describe('profileFor', () => {
	it('names the profile for each sport', () => {
		expect(profileFor('basketball')).toBe('Branham Basketball MK2');
		expect(profileFor('soccer')).toBe('Branham Soccer MK2');
	});
});

describe('sportWatcher', () => {
	it('is silent on the first state', () => {
		expect(run('soccer')).toEqual([]);
		expect(run('basketball')).toEqual([]);
	});
	it('is silent while the sport stays the same', () => {
		expect(run('basketball', 'basketball')).toEqual([]);
		expect(run('soccer', 'soccer')).toEqual([]);
	});
	it('fires once per change', () => {
		expect(run('basketball', 'soccer', 'soccer')).toEqual(['soccer']);
		expect(run('soccer', 'basketball')).toEqual(['basketball']);
		expect(run('basketball', 'soccer', 'basketball')).toEqual(['soccer', 'basketball']);
	});
});

describe('switchDevices', () => {
	it('switches each device to the sport profile', () => {
		const calls: string[] = [];
		switchDevices(['a', 'b'], 'soccer', (id, p) => { calls.push(`${id}:${p}`); return Promise.resolve(); }, () => undefined);
		expect(calls).toEqual(['a:Branham Soccer MK2', 'b:Branham Soccer MK2']);
	});
	it('logs a rejection and a synchronous throw without throwing', async () => {
		const logs: string[] = [];
		const log = (m: string): void => void logs.push(m);
		switchDevices(['a'], 'soccer', () => Promise.reject(new Error('no profile')), log);
		switchDevices(['b'], 'soccer', () => { throw new Error('boom'); }, log);
		await Promise.resolve();
		await Promise.resolve();
		expect(logs).toHaveLength(2);
	});
});
