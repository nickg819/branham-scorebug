import type { Design, Team } from '../../../shared/types';
import { TEAM_ORDER, sideOf } from '../sides';

// Football keeps the prototype's class names. The shared sizes live in bug.css; football.css adds only what is football's own, under .bug.football.
// Team text and logos are filled in by the FootballBug. B rows show the short name, C plates the full name.
const FX = '<div class="fx"><i class="flash"></i><i class="shine"></i></div>';

// a drawn football; both teams keep its room (beside the score in B, on the logo side of the name in C), so nothing moves when it changes hands
const SHELL = 'M49 172C73 130 125 96 180 96S287 130 311 172Q315 180 311 188C287 230 235 264 180 264S73 230 49 188Q45 180 49 172Z';
const BALL = `<span class="poss"><svg viewBox="44 92 272 176" aria-hidden="true">
    <path d="${SHELL}" fill="#5a1f11"/><path d="M49 186C90 222 140 239 180 239S270 222 311 186C287 230 235 264 180 264S73 230 49 186Z" fill="#47130a"/>
    <path d="M108 117Q82 180 108 243M252 117Q278 180 252 243" stroke="#f6f7f7" stroke-width="17" fill="none"/>
    <path d="M135 174.5H225M143.5 162V186M162 162V186M180 162V186M198 162V186M216.5 162V186" stroke="#f6f7f7" stroke-width="7" stroke-linecap="round" fill="none"/>
    <path d="M135 174.5H225" stroke="#f6f7f7" stroke-width="13" stroke-linecap="round"/>
    <path d="${SHELL}" fill="none" stroke="#350a05" stroke-width="5"/></svg></span>`;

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
