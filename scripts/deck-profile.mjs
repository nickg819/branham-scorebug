// Builds Branham-Scorebug.streamDeckProfile, in dist/ and for download in site/js/: one folder per sport for the 15-key Stream Deck MK.2.
// A folder's top left key is always Back, and the arrow at the top right opens the next page. Sports whose keys are not in the manifest are left out.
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
const downs = (what) => key('downs', { downs: what });

const previous = key('period', { step: '-1' });
const horn = key('horn');

const BACK = 'back';
const NEXT = 'next';
const both = (id, settings) => [A(id, settings), H(id, settings)];

// team keys, given left to right, as two matching rows: the opponent, then Branham
const teamRows = (...pairs) => [pairs.map((p) => p[0]), pairs.map((p) => p[1])];
const game = [BACK, clock, next, show, NEXT];
const clockRow = [BACK, clockBy(-60), clockBy(-1), clockBy(1), clockBy(60)];

// page 1 is what changes most, later pages the rest; the top row is the game, the rows under it the teams
const SPORTS = {
	basketball: [
		[game, ...teamRows(both('score', pts(1)), both('score', pts(2)), both('score', pts(3)), both('score', pts(-1)), both('score', pts(-2)))],
		[clockRow, ...teamRows(both('timeout', { kind: '60' }), both('timeout', { kind: '30' }), both('foul', pts(1)), both('foul', pts(-1)), [key('doublefoul'), note])],
	],
	soccer: [
		[game, ...teamRows(
			both('score', pts(1)), both('score', pts(-1)),
			both('card', { cardKind: 'yellow' }), both('card', { cardKind: 'second' }), both('card', { cardKind: 'red' }),
		)],
		[clockRow, ...teamRows(both('pk', { pkResult: 'make' }), both('pk', { pkResult: 'miss' }), both('pk', { pkResult: 'undo' }), [horn, null], [key('final'), note])],
	],
	// pages 1 and 2 hold what a gym scoreboard's controller has, page 3 the break clock, cards and corrections
	volleyball: [
		[game, ...teamRows(both('score', pts(1)), both('call', { call: 'ace' }), both('call', { call: 'kill' }), both('call', { call: 'block' }), both('score', pts(-1)))],
		[
			[BACK, horn, key('setnumber', { step: '-1' }), key('setnumber', { step: '1' }), NEXT],
			...teamRows(both('timeout'), both('serve'), both('sub', { step: '1' }), both('setswon', { step: '1' }), both('setswon', { step: '-1' })),
		],
		[
			[BACK, clockBy(-60), clockBy(60), null, note],
			...teamRows(
				both('sub', { step: '-1' }), both('vbcard', { vbCard: 'yellow' }), both('vbcard', { vbCard: 'red' }),
				both('vbcard', { vbCard: 'delayW' }), both('vbcard', { vbCard: 'delayP' }),
			),
		],
	],
	// pitches, then hits; runs sit in the last column
	baseball: [
		[
			[BACK, pitch('looking'), next, show, NEXT],
			[pitch('ball'), pitch('strike'), pitch('foul'), play('out'), A('score', pts(1))],
			[play('single'), play('double'), play('triple'), play('hr'), H('score', pts(1))],
		],
		[
			[BACK, play('walk'), play('ibb'), note, NEXT],
			[base('1'), base('2'), base('3'), base('clear'), A('score', pts(-1))],
			[play('hbp'), play('error'), A('pitcher'), H('pitcher'), H('score', pts(-1))],
		],
		[
			[BACK, fix('ball-1'), fix('strike-1'), fix('out-1'), fix('out+1')],
			...teamRows(
				both('pitcher', { pitches: '1' }), both('pitcher', { pitches: '-1' }), both('teamstat', { stat: 'errors', delta: '1' }),
				[previous, key('linescore')], [horn, key('final')],
			),
		],
	],
	// page 1 scores and downs, page 2 the ball and timeouts, page 3 what is rare, page 4 the clock
	football: [
		[game, ...teamRows(
			both('fbscore', { fbScore: 'touchdown' }), both('fbscore', { fbScore: 'fieldGoal' }),
			[downs('next'), downs('first')], [key('flag'), key('turnover', { turnover: 'possession' })],
			[key('try', { tryResult: 'good' }), key('try', { tryResult: 'noGood' })],
		)],
		[
			[BACK, downs('down-1'), downs('togo-1'), downs('togo+1'), NEXT],
			...teamRows([downs('1'), downs('-1')], [downs('5'), downs('-5')], [downs('10'), downs('-10')], [downs('next'), downs('first')], both('timeout')),
		],
		[
			[BACK, key('series', { series: 'kickoff' }), key('turnover', { turnover: 'interception' }), key('turnover', { turnover: 'fumble' }), NEXT],
			...teamRows(
				both('fbscore', { fbScore: 'safety' }), both('score', pts(-1)),
				[key('series', { series: 'otSeries' }), key('series', { series: 'comeback' })], [key('twominute'), key('downbar')], [horn, note],
			),
		],
		[clockRow, ...teamRows(both('score', pts(1)), [previous, null])],
	],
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

function gridKeys(rows, nextPage, sport) {
	const out = {};
	rows.forEach((row, y) => row.forEach((k, x) => {
		if (k) out[`${x},${y}`] = k === BACK ? back() : k === NEXT ? folder(nextPage, NEXT) : pluginKey({ ...k, settings: { ...k.settings, sport } });
	}));
	return out;
}

const built = (pages) => pages.flat(2).every((k) => k === null || typeof k === 'string' || actions.has(k.id));
const sports = Object.keys(SPORTS).filter((s) => built(SPORTS[s]));
const [home, blank] = [randomUUID(), randomUUID()];
const homeKeys = {};
sports.forEach((s, x) => {
	const ids = SPORTS[s].map(() => randomUUID());
	homeKeys[`${x},0`] = folder(ids[0], s);
	SPORTS[s].forEach((rows, i) => addPage(ids[i], gridKeys(rows, ids[i + 1], s), ids[i + 1] ? [NEXT] : []));
});
addPage(home, homeKeys, sports);
addPage(blank, null);
files[`${root}/manifest.json`] = strToU8(JSON.stringify({
	Device: { Model: '20GBA9901', UUID: '' }, Name: 'Branham Scorebug', Pages: { Current: home, Default: blank, Pages: [home] }, Version: '3.0',
}));
files['package.json'] = strToU8(JSON.stringify({
	AppVersion: '8.0.0', DeviceModel: '20GBA9901', DeviceSettings: null, FormatVersion: 1, OSType: 'Windows', OSVersion: '10.0', RequiredPlugins: [ID],
}));

const zip = zipSync(files);
for (const dir of ['dist', 'site/js']) {
	mkdirSync(dir, { recursive: true });
	writeFileSync(`${dir}/Branham-Scorebug.streamDeckProfile`, zip);
}
console.log(`deck profile: ${sports.join(', ')}`);
