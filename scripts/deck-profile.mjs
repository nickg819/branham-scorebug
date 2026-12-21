// Builds dist/Branham Scorebug.streamDeckProfile: one folder per sport for the 15-key Stream Deck MK.2.
// A folder's top left key is always Back, and the top right opens More. Sports whose keys are not in the manifest are left out.
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { strToU8, zipSync } from 'fflate';

const ID = 'com.branham.scorebug';
const manifest = JSON.parse(readFileSync(`${ID}.sdPlugin/manifest.json`, 'utf8'));
const actions = new Map(manifest.Actions.map((a) => [a.UUID.slice(ID.length + 1), a]));

const key = (id, settings = {}) => ({ id, settings });
const team = (id, t, settings = {}) => key(id, { team: t, ...settings });
const A = (id, settings) => team(id, 'away', settings);
const H = (id, settings) => team(id, 'home', settings);
const clockBy = (seconds) => key('clockadjust', { seconds: String(seconds) });
const [clock, next, show, note] = ['clock', 'period', 'visibility', 'note'].map((id) => key(id));
const pts = (delta) => ({ delta: String(delta) });
const play = (kind) => key('play', { play: kind });
const pitch = (kind) => key('pitch', { pitch: kind });
const base = (b) => key('base', { base: b });
const fix = (f) => key('countfix', { fix: f });

const BACK = 'back';
const MORE = 'more';

// rows read left to right; the opponent is on the left and Branham on the right, as on the bug
const SPORTS = {
	basketball: {
		main: [
			[BACK, A('score', pts(1)), clock, H('score', pts(1)), MORE],
			[A('foul', pts(1)), A('score', pts(2)), next, H('score', pts(2)), H('foul', pts(1))],
			[A('timeout', { kind: '60' }), A('score', pts(3)), show, H('score', pts(3)), H('timeout', { kind: '60' })],
		],
		more: [
			[BACK, clockBy(-1), key('doublefoul'), clockBy(1), null],
			[A('timeout', { kind: '30' }), A('foul', pts(-1)), note, H('foul', pts(-1)), H('timeout', { kind: '30' })],
			[A('score', pts(-1)), null, null, null, H('score', pts(-1))],
		],
	},
	soccer: {
		main: [
			[BACK, A('card', { cardKind: 'yellow' }), clock, H('card', { cardKind: 'yellow' }), MORE],
			[A('score', pts(1)), A('card', { cardKind: 'red' }), next, H('card', { cardKind: 'red' }), H('score', pts(1))],
			[A('pk', { pkResult: 'make' }), A('pk', { pkResult: 'miss' }), show, H('pk', { pkResult: 'miss' }), H('pk', { pkResult: 'make' })],
		],
		more: [
			[BACK, A('card', { cardKind: 'second' }), key('final'), H('card', { cardKind: 'second' }), null],
			[A('score', pts(-1)), clockBy(-60), note, clockBy(60), H('score', pts(-1))],
			[A('pk', { pkResult: 'undo' }), clockBy(-1), null, clockBy(1), H('pk', { pkResult: 'undo' })],
		],
	},
	volleyball: {
		main: [
			[BACK, A('call', { call: 'ace' }), clock, H('call', { call: 'ace' }), MORE],
			[A('score', pts(1)), A('call', { call: 'kill' }), next, H('call', { call: 'kill' }), H('score', pts(1))],
			[A('timeout'), A('call', { call: 'block' }), show, H('call', { call: 'block' }), H('timeout')],
		],
		more: [
			[BACK, A('vbcard', { vbCard: 'yellow' }), note, H('vbcard', { vbCard: 'yellow' }), null],
			[A('score', pts(-1)), A('vbcard', { vbCard: 'red' }), A('sub', { step: '-1' }), H('vbcard', { vbCard: 'red' }), H('score', pts(-1))],
			[A('sub', { step: '1' }), A('serve'), H('sub', { step: '-1' }), H('serve'), H('sub', { step: '1' })],
		],
	},
	baseball: {
		main: [
			[BACK, pitch('ball'), pitch('strike'), pitch('foul'), MORE],
			[A('score', pts(1)), play('single'), play('double'), play('triple'), H('score', pts(1))],
			[play('out'), pitch('looking'), show, play('hr'), next],
		],
		more: [
			[BACK, fix('out-1'), base('2'), fix('strike-1'), key('linescore')],
			[A('pitcher'), base('3'), note, base('1'), H('pitcher')],
			[A('score', pts(-1)), play('hbp'), base('clear'), play('error'), H('score', pts(-1))],
		],
	},
	football: {
		main: [
			[BACK, A('timeout'), clock, H('timeout'), MORE],
			[A('fbscore', { fbScore: 'touchdown' }), key('downs', { downs: 'next' }), key('flag'), key('downs', { downs: 'first' }), H('fbscore', { fbScore: 'touchdown' })],
			[A('fbscore', { fbScore: 'fieldGoal' }), key('try', { tryResult: 'good' }), show, key('turnover', { turnover: 'interception' }), H('fbscore', { fbScore: 'fieldGoal' })],
		],
		more: [
			[BACK, clockBy(-1), key('series', { series: 'kickoff' }), clockBy(1), next],
			[A('fbscore', { fbScore: 'safety' }), key('try', { tryResult: 'noGood' }), note, key('downbar'), H('fbscore', { fbScore: 'safety' })],
			[A('score', pts(-1)), key('turnover', { turnover: 'fumble' }), key('twominute'), key('series', { series: 'comeback' }), H('score', pts(-1))],
		],
	},
};

const action = (uuid, name, settings, plugin, states) => ({
	ActionID: randomUUID(), LinkedTitle: true, Name: name, Plugin: plugin, Resources: null, Settings: settings, State: 0, States: states, UUID: uuid,
});
const builtIn = (uuid, name, settings, states) => action(uuid, name, settings, { Name: name, UUID: uuid, Version: '1.0' }, states);
const back = () => builtIn('com.elgato.streamdeck.profile.backtoparent', 'Parent Folder', {}, [{}]);
const folder = (page, icon) => builtIn('com.elgato.streamdeck.profile.openchild', 'Create Folder', { ProfileUUID: page },
	[{ Image: `Images/${icon}.png`, ShowTitle: false, Title: '' }]);

function pluginKey({ id, settings }) {
	const a = actions.get(id);
	return action(a.UUID, a.Name, settings, { Name: manifest.Name, UUID: ID, Version: manifest.Version }, [{}]);
}

const files = {};
const root = `Profiles/${randomUUID().toUpperCase()}.sdProfile`;

// one page of keys; icons are the pictures its folder keys use
function addPage(id, keys, icons = []) {
	const dir = `${root}/Profiles/${id.toUpperCase()}`;
	files[`${dir}/manifest.json`] = strToU8(JSON.stringify({ Controllers: [{ Actions: keys, Type: 'Keypad' }], Icon: '', Name: '' }));
	for (const i of icons) files[`${dir}/Images/${i}.png`] = readFileSync(`scripts/deck-icons/${i}.png`);
}

function gridKeys(rows, morePage) {
	const out = {};
	rows.forEach((row, y) => row.forEach((k, x) => {
		if (k) out[`${x},${y}`] = k === BACK ? back() : k === MORE ? folder(morePage, MORE) : pluginKey(k);
	}));
	return out;
}

const built = ({ main, more }) => [...main, ...more].flat().every((k) => k === null || typeof k === 'string' || actions.has(k.id));
const sports = Object.keys(SPORTS).filter((s) => built(SPORTS[s]));
const [home, blank] = [randomUUID(), randomUUID()];
const homeKeys = {};
sports.forEach((s, x) => {
	const [main, more] = [randomUUID(), randomUUID()];
	homeKeys[`${x},0`] = folder(main, s);
	addPage(main, gridKeys(SPORTS[s].main, more), [MORE]);
	addPage(more, gridKeys(SPORTS[s].more));
});
addPage(home, homeKeys, sports);
addPage(blank, null);
files[`${root}/manifest.json`] = strToU8(JSON.stringify({
	Device: { Model: '20GBA9901', UUID: '' }, Name: 'Branham Scorebug', Pages: { Current: home, Default: blank, Pages: [home] }, Version: '3.0',
}));
files['package.json'] = strToU8(JSON.stringify({
	AppVersion: '8.0.0', DeviceModel: '20GBA9901', DeviceSettings: null, FormatVersion: 1, OSType: 'Windows', OSVersion: '10.0', RequiredPlugins: [ID],
}));

mkdirSync('dist', { recursive: true });
writeFileSync('dist/Branham Scorebug.streamDeckProfile', zipSync(files));
console.log(`deck profile: ${sports.join(', ')}`);
