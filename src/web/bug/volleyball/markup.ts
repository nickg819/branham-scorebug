import type { Design, Team } from '../../../shared/types';
import type { SetCell } from '../../../shared/volleyball/view';
import { TEAM_ORDER, sideOf } from '../sides';

// Volleyball keeps the prototype's class names; volleyball.css scopes every rule under .bug.volleyball and overrides bug.css
// where both match. Team text and logos are filled in by the VolleyballBug. B rows show the short name, C plates the full name.
const FX = '<div class="fx"><i class="flash"></i><i class="shine"></i></div>';

// the serving team's drawn ball; every row holds its space, so the serve never moves a name; on a C plate that space is on the logo side
const SERVE = `<span class="srv"><svg class="ball" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10.6" fill="#fff" stroke="#0e0f13" stroke-width="1.5"/>
    <path d="M12 12C12.6 7.6 11.4 4.2 8.6 1.9M12 12C8.2 13.7 5.6 16.4 4.6 19.8M12 12C15.9 14.6 19.2 15 22.2 14.2M12.3 1.5C16.2 4.6 17.6 8.6 16.9 13.4M2 9.6C5.6 9.2 9 10.1 12 12M13.8 22.3C11.4 19.2 10.4 15.7 12 12"
      fill="none" stroke="#0e0f13" stroke-width="1.4" stroke-linecap="round"/></svg></span>`;

const CENTER = '<span class="cells"></span><span class="per"></span><span class="time num"></span>';

function bRow(team: Team): string {
	return `<div class="b-row ${sideOf('b', team)}" data-team="${team}">
    <div class="chip"><i class="logo"></i></div>
    <div class="mid"><span class="name"></span><span class="pips"></span></div>
    <span class="hist num"></span>${SERVE}<span class="sw num"></span><span class="score num"></span>${FX}</div>`;
}

function cSlot(team: Team): string {
	const side = sideOf('c', team);
	return `<div class="c-slot ${side}" data-team="${team}"><span class="c-tab tab"></span>
    <div class="c-plate ${side}"><div class="in"><i class="logo"></i>${SERVE}
      <span class="name"></span><span class="sw num"></span><span class="score num"></span></div>${FX}</div>
    <div class="c-meta"><span class="pips"></span><span class="lab">TIMEOUTS</span></div></div>`;
}

const B = `<div class="b-box"><div class="b-rows">${TEAM_ORDER.map(bRow).join('')}</div>
    <div class="b-side">${CENTER}</div>
    <div class="b-tags">${TEAM_ORDER.map((t) => `<span class="b-tag" data-tag="${t}"></span>`).join('')}</div></div>
  <div class="b-info tab"><span class="txt"></span></div>`;

const C = `<div class="c-row">${cSlot('away')}<div class="c-center">${CENTER}</div>${cSlot('home')}
    <div class="c-event"><div class="fill">TIMEOUT</div></div><div class="c-hist num"></div>
    <div class="c-note" data-side="none"><div class="in"><i class="sweep"></i><span class="txt"></span></div></div></div>`;

export const VOLLEYBALL_SKELETON: Record<Design, string> = { b: B, c: C };

const mark = (cls: string, on: boolean): string => (on ? `<i class="${cls}">` : '<i>');

export const pipsHTML = (used: number, total: number): string =>
	Array.from({ length: total }, (_, i) => `${mark('used', i < used)}</i>`).join('');

export const cellsHTML = (cells: SetCell[]): string => cells.map((c) => `<i class="${c}"></i>`).join('');

type SetPoints = Record<Team, number>;

const pointsHTML = (set: SetPoints, team: Team, cell: SetCell): string => `${mark('w', cell === `won-${team}`)}${set[team]}</i>`;

// B: the team's points in each finished set, one column per set; the winner's number is bright
export const histRowHTML = (sets: SetPoints[], cells: SetCell[], team: Team): string =>
	sets.map((set, i) => pointsHTML(set, team, cells[i])).join('');

// C: one 'SET 1 21-25' per finished set, away first like the plates
export const histStripHTML = (sets: SetPoints[], cells: SetCell[]): string => sets.map((set, i) =>
	`<span class="hc"><b>SET ${i + 1}</b><em>${TEAM_ORDER.map((t) => pointsHTML(set, t, cells[i])).join('-')}</em></span>`).join('');
