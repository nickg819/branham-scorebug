import type { GameState, Sport } from '../shared/types';

export const PROFILES: Record<Sport, string> = {
	basketball: 'Branham Basketball MK2',
	soccer: 'Branham Soccer MK2',
	volleyball: 'Branham Volleyball MK2',
	baseball: 'Branham Baseball MK2',
	football: 'Branham Football MK2',
};

export function profileFor(sport: Sport): string {
	return PROFILES[sport];
}

// silent on the first state it sees (startup, restored game); fires once per sport change
export function sportWatcher(onSwitch: (sport: Sport) => void): (s: GameState) => void {
	let last: Sport | null = null;
	return (s) => {
		const prev = last;
		last = s.sport;
		if (prev !== null && prev !== s.sport) onSwitch(s.sport);
	};
}

// switchToProfile resolves once the request is sent and does not check the manifest; a failed send is logged, never thrown
export function switchDevices(
	deviceIds: string[],
	sport: Sport,
	switchTo: (deviceId: string, profile: string) => Promise<void>,
	log: (msg: string, err?: unknown) => void,
): void {
	for (const id of deviceIds) {
		try {
			switchTo(id, profileFor(sport)).catch((err: unknown) => log(`scorebug: profile switch failed for ${id}`, err));
		} catch (err) {
			log(`scorebug: profile switch failed for ${id}`, err);
		}
	}
}
