import { SPORT_STATS, STAT_NAME_MAX, STAT_ROWS_MAX, mergeRows, type StatRow } from './stats';
import type { Sport } from './types';

// reads a table copied from a spreadsheet or a stat sheet: one heading row, then a row for each player
export interface TableResult {
	rows: StatRow[];
	error: string; // '' when the table was read
}

const NUM_HEADS = ['#', 'no', 'no.', 'num', 'number', 'jersey'];
const NAME_HEADS = ['name', 'player', 'player name', 'athlete', 'athlete name'];

interface Columns {
	num: number;
	name: number;
	stats: [number, string][];
}

// tabs from a spreadsheet, else commas, where "Short, Jackson" in quotes is one cell
function cells(line: string): string[] {
	if (line.includes('\t')) return line.split('\t').map((c) => c.trim());
	return [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].trim().replace(/^"|"$/g, '').replace(/""/g, '"').trim());
}

function columnsOf(row: string[], sport: Sport): Columns | null {
	const heads = row.map((c) => c.toLowerCase().replace(/\s+/g, ' '));
	const name = heads.findIndex((c) => NAME_HEADS.includes(c));
	if (name < 0) return null;
	const defs = Object.entries(SPORT_STATS[sport]?.stats ?? {});
	const stats = heads.flatMap((c, i): [number, string][] => {
		const def = defs.find(([, d]) => d.columns.includes(c));
		return def ? [[i, def[0]]] : [];
	});
	return { num: heads.findIndex((c) => NUM_HEADS.includes(c)), name, stats };
}

// "Short, Jackson (Jr)" -> "Jackson Short"
function cleanName(cell: string): string {
	const t = cell.replace(/\s*\([^)]*\)\s*$/, '').trim();
	const [last, first] = t.split(',').map((x) => x.trim());
	return (first ? `${first} ${last}` : t).slice(0, STAT_NAME_MAX);
}

// null for a cell with no number in it; .812 in a percent column is 81.2
function cellValue(cell: string, key: string, sport: Sport): number | null {
	const t = cell.replace(/[%,\s]/g, '');
	const n = Number(t);
	if (t === '' || !Number.isFinite(n)) return null;
	const percent = SPORT_STATS[sport]?.stats[key]?.format === 'percent';
	return percent && !cell.includes('%') && n <= 1 ? n * 100 : n;
}

const TOTALS = /^(season |team )?totals?$/i;

function playerRow(row: string[], c: Columns, sport: Sport): StatRow | null {
	const name = cleanName(row[c.name] ?? '');
	const num = c.num < 0 ? '' : (row[c.num] ?? '').replace(/^#/, '');
	if (!/[a-z]/i.test(name) || TOTALS.test(name) || !/^\d{0,3}$/.test(num)) return null;
	const values: Record<string, number> = {};
	for (const [i, key] of c.stats) {
		const n = cellValue(row[i] ?? '', key, sport);
		if (n !== null) values[key] = n;
	}
	return { num, name, values };
}

// headings copied from a web page can come one to a line; this joins them back into a row, from the number or name on
function stackedHeads(lines: string[]): string[] {
	const heads = lines.map((c) => c.toLowerCase());
	const name = heads.findLastIndex((c) => NAME_HEADS.includes(c));
	if (name < 0) return [];
	return lines.slice(NUM_HEADS.includes(heads[name - 1] ?? '') ? name - 1 : name);
}

// a new heading row starts another table, so several can be pasted at once
export function readTable(text: string, sport: Sport): TableResult {
	let columns: Columns | null = null;
	let single: string[] = []; // the one-cell lines just above this one
	const found: StatRow[] = [];
	for (const line of text.split(/\r?\n/)) {
		const row = cells(line);
		if (row.filter(Boolean).length < 2) {
			if (line.trim()) single.push(line.trim());
			continue;
		}
		columns = columnsOf(stackedHeads(single), sport) ?? columns;
		single = [];
		const heads = columnsOf(row, sport);
		if (heads) columns = heads;
		else if (columns) {
			const p = playerRow(row, columns, sport);
			if (p) found.push(p);
		}
	}
	const rows = mergeRows([], found);
	if (!columns) return { rows: [], error: 'No heading row found. The first row needs a Name or Player column.' };
	if (rows.length === 0) return { rows, error: 'No players found under the heading row.' };
	if (rows.length > STAT_ROWS_MAX) return { rows: [], error: `That is ${rows.length} players. The most is ${STAT_ROWS_MAX}.` };
	return { rows, error: '' };
}
