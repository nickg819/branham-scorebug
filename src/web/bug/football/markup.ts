import type { Design, Team } from '../../../shared/types';
import { TEAM_ORDER, sideOf } from '../sides';

// Football keeps the prototype's class names. The shared sizes live in bug.css; football.css adds only what is football's own, under .bug.football.
// Team text and logos are filled in by the FootballBug. B rows show the short name, C plates the full name.
const FX = '<div class="fx"><i class="flash"></i><i class="shine"></i></div>';

// a drawn football; both teams keep its room (beside the score in B, on the logo side of the name in C), so nothing moves when it changes hands
const BALL = `<span class="poss"><svg viewBox="0 0 40 24" aria-hidden="true">
    <path d="M2 12C10 1.5 30 1.5 38 12C30 22.5 10 22.5 2 12Z" fill="#8a4a22" stroke="#fff" stroke-width="2"/>
    <path d="M13 12H27M16.5 9.5V14.5M20 9.5V14.5M23.5 9.5V14.5" stroke="#fff" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg></span>`;

const CLOCK = '<span class="per"></span><span class="time num"></span><span class="rc">RUNNING CLOCK</span>';

// down and distance, with the event layer (FLAG, TIMEOUT, 1ST DOWN) that slides up over it
const hero = (cls: string): string => `<div class="hero ${cls}"><div class="body"><div class="line"><span class="dd"></span><span class="spot"></span></div></div>
    <div class="ev"><span class="txt"></span></div></div>`;

function bRow(team: Team): string {
	return `<div class="b-row ${sideOf('b', team)}" data-team="${team}">
    <div class="chip"><i class="logo"></i></div>
    <div class="mid"><div class="title"><span class="name"></span></div><div class="meta"><span class="pips"></span></div></div>
    ${BALL}<span class="score num"></span>${FX}</div>`;
}

function cSlot(team: Team): string {
	const side = sideOf('c', team);
	return `<div class="c-slot ${side}" data-team="${team}">
    <div class="c-plate ${side}"><div class="in"><i class="logo"></i>${BALL}
      <span class="name"></span><span class="score num"></span></div>${FX}</div>
    <div class="c-meta"><span class="pips"></span></div></div>`;
}

const B = `<div class="b-box"><div class="b-top"><div class="b-rows">${TEAM_ORDER.map(bRow).join('')}</div>
    <div class="b-side">${CLOCK}</div></div>
    ${hero('b-down')}</div>
  <div class="b-info tab"><span class="txt"></span></div>`;

const C = `<div class="c-row">${cSlot('away')}<div class="c-center">${CLOCK}</div>${cSlot('home')}
    ${hero('c-down')}
    <div class="c-note" data-side="none"><div class="in"><i class="sweep"></i><span class="txt"></span></div></div></div>`;

export const FOOTBALL_SKELETON: Record<Design, string> = { b: B, c: C };

// one bar per timeout the team started the half (or overtime) with
export const pipsHTML = (left: number, total: number): string =>
	Array.from({ length: Math.max(left, total) }, (_, i) => `<i class="${i < left ? '' : 'used'}"></i>`).join('');
