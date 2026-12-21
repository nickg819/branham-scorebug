import type { BaseballState } from '../../../shared/baseball/types';
import { type LineRow, lineRows } from '../../../shared/baseball/view';
import type { Design, Team } from '../../../shared/types';
import { TEAM_ORDER, sideOf } from '../sides';

// Class names are the prototype's; baseball.css scopes every rule under .bug.baseball and overrides bug.css where both match.
// Team text and logos are filled in by the BaseballBug. B rows show the short name, C plates the full name.
const FX = '<div class="fx"><i class="flash"></i><i class="shine"></i></div>';

// game state: inning, diamond with outs, count; FINAL and the strikeout stamp lie over it. per and time carry the shared sizes
const GS = `<div class="inn"><i class="arrow"></i><span class="per lab"></span><span class="time inum num"></span></div>
    <div class="dia-col"><div class="dia"><i data-base="2"></i><i data-base="3"></i><i data-base="1"></i></div>
      <div class="outs"><i></i><i></i><i></i></div></div>
    <div class="cnt num"><span class="bl"></span><span class="dash">-</span><span class="st"></span></div>
    <div class="fin"><span class="time ftxt"></span></div><div class="kst"><b>K</b></div>`;

function bRow(team: Team): string {
	return `<div class="b-row ${sideOf('b', team)}" data-team="${team}">
    <div class="chip"><i class="logo"></i></div>
    <div class="mid"><span class="name"></span><i class="bat"></i></div>
    <span class="score num"></span>${FX}</div>`;
}

function cSlot(team: Team): string {
	const side = sideOf('c', team);
	return `<div class="c-slot ${side}" data-team="${team}">
    <div class="c-plate ${side}"><div class="in"><i class="logo"></i><i class="bat"></i>
      <span class="name"></span><span class="score num"></span></div>${FX}</div></div>`;
}

const B = `<div class="b-box"><div class="b-rows">${TEAM_ORDER.map(bRow).join('')}</div><div class="gs b-side">${GS}</div></div>
  <div class="b-linew"><div class="lsw"></div></div>
  <div class="b-info tab"><span class="txt"></span></div>`;

const C = `<div class="c-row">${cSlot('away')}<div class="gs c-center">${GS}</div>${cSlot('home')}
    <div class="c-note" data-side="none"><div class="in"><i class="sweep"></i><span class="txt"></span></div></div>
    <div class="c-line tab lsw"></div></div>`;

export const BASEBALL_SKELETON: Record<Design, string> = { b: B, c: C };

function cell(tag: 'th' | 'td', text: string | number, className = ''): HTMLElement {
	return Object.assign(document.createElement(tag), { textContent: String(text), className });
}

function tableRow(cells: HTMLElement[]): HTMLTableRowElement {
	const tr = document.createElement('tr');
	tr.append(...cells);
	return tr;
}

// inning numbers, the one being played marked, then R H E
function headRow(s: BaseballState, innings: number): HTMLTableRowElement {
	const live = s.phase === 'final' ? 0 : s.inning;
	const nums = Array.from({ length: innings }, (_, i) => cell('th', i + 1, i + 1 === live ? 'now' : ''));
	return tableRow([cell('th', ''), ...nums, cell('th', 'R', 'r'), cell('th', 'H'), cell('th', 'E')]);
}

function teamRow(short: string, row: LineRow): HTMLTableRowElement {
	return tableRow([cell('td', short, 'tm'), ...row.cells.map((c) => cell('td', c)),
		cell('td', row.r, 'r'), cell('td', row.h, 'he'), cell('td', row.e, 'he')]);
}

// everything the line score shows; it is redrawn when this changes
export const lineKey = (s: BaseballState): string =>
	JSON.stringify([lineRows(s), s.inning, s.phase, TEAM_ORDER.map((team) => s.teams[team].short)]);

// line score: runs by inning, then R H E
export function lineTable(s: BaseballState): HTMLTableElement {
	const rows = lineRows(s);
	const table = Object.assign(document.createElement('table'), { className: 'ls' });
	table.append(headRow(s, rows.away.cells.length), ...TEAM_ORDER.map((team) => teamRow(s.teams[team].short, rows[team])));
	return table;
}
