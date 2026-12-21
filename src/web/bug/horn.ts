const HORN_S = 1.6;
const TONES = [233, 294, 349]; // Hz; together they read as a gym horn
const LEVEL = 0.12;

let audio: AudioContext | null = null;

// a drawn sound, so no audio file ships; it plays from the bug's page, which is the OBS source
export async function playHorn(): Promise<void> {
	try {
		audio ??= new AudioContext();
		await audio.resume();
		const [from, to] = [audio.currentTime, audio.currentTime + HORN_S];
		const gain = audio.createGain();
		gain.gain.setValueAtTime(0, from);
		gain.gain.linearRampToValueAtTime(LEVEL, from + 0.03);
		gain.gain.setValueAtTime(LEVEL, to - 0.08);
		gain.gain.linearRampToValueAtTime(0, to);
		gain.connect(audio.destination);
		for (const hz of TONES) {
			const tone = new OscillatorNode(audio, { type: 'sawtooth', frequency: hz });
			tone.connect(gain);
			tone.start(from);
			tone.stop(to);
		}
	} catch (err) {
		console.error('scorebug: the horn did not play', err);
	}
}
