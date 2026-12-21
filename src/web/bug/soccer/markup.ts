import type { Design, Team } from '../../../shared/types';
import { TEAM_ORDER, sideOf } from '../sides';

// Soccer keeps the prototype's class names; soccer.css scopes every rule under .bug.soccer and overrides bug.css where both match.
// Team text and logos are filled in by the SoccerBug. B rows show the short name, C plates the full name.
const FX = '<div class="fx"><i class="flash"></i><i class="shine"></i></div>';

function bRow(team: Team): string {
	return `<div class="b-row ${sideOf('b', team)}" data-team="${team}">
    <div class="chip"><i class="logo"></i></div>
    <div class="mid"><div class="l1"><span class="name"></span><span class="cards"></span></div><span class="pk"></span></div>
    <span class="score num"></span><span class="pkt num"></span>${FX}</div>`;
}

function cSlot(team: Team): string {
	const side = sideOf('c', team);
	return `<div class="c-slot ${side}" data-team="${team}">
    <div class="c-plate ${side}"><div class="in"><i class="logo"></i><span class="name"></span>
      <span class="score num"></span><span class="pkt num"></span></div>${FX}</div>
    <div class="c-meta"><span class="cards"></span><span class="pk"></span></div></div>`;
}

const B = `<div class="b-box"><div class="b-rows">${TEAM_ORDER.map(bRow).join('')}</div>
    <div class="b-side"><span class="per"></span><span class="time num"></span></div></div>
  <div class="b-info tab"><span class="txt"></span></div>`;

const C = `<div class="c-row">${cSlot('away')}<div class="c-center"><span class="per"></span><span class="time num"></span></div>${cSlot('home')}
    <div class="c-note" data-side="none"><div class="in"><i class="sweep"></i><span class="txt"></span></div></div></div>`;

export const SOCCER_SKELETON: Record<Design, string> = { b: B, c: C };

// shootout slots for one team
export const pkHTML = (classes: string[]): string => classes.map((c) => `<i class="${c}"></i>`).join('');

// one red marker per player sent off
export function setCards(el: HTMLElement, n: number): void {
	while (el.children.length < n) el.append(Object.assign(document.createElement('i'), { className: 'rc' }));
	while (el.children.length > n) el.lastElementChild?.remove();
}
