import { timeoutTotals } from '../../shared/rules';
import type { Design, BasketballState, Team, TeamInfo } from '../../shared/types';
import { TEAM_ORDER, sideOf } from './sides';

// TOL (timeouts left) labels the pips so viewers do not read them as fouls; grouped so C's mirrored side keeps it before the pips
const TOL = '<span class="tl"><span class="tol">TOL</span><div class="pips"></div></span>';

// B shows bonus as a small gold box with a black B after the name (user request; the prototype had a BONUS tab).
// B row and C slot carry their position class; team-specific text and logos are filled in by the Bug
function bRow(team: Team): string {
	return `<div class="b-row ${sideOf('b', team)}" data-team="${team}">
    <div class="chip"><i class="logo"></i></div>
    <div class="mid"><div class="title"><div class="name"></div><span class="bonus-b">B</span></div><div class="meta">${TOL}<span class="fouls"></span></div></div>
    <span class="score num"></span><div class="fx"><i class="flash"></i><i class="shine"></i></div></div>`;
}

function cSlot(team: Team): string {
	const side = sideOf('c', team);
	return `<div class="c-slot ${side}" data-team="${team}"><span class="c-tab tab">BONUS</span>
    <div class="c-plate ${side}"><div class="in"><i class="logo"></i><span class="name"></span>
      <span class="score num"></span></div><div class="fx"><i class="flash"></i><i class="shine"></i></div></div>
    <div class="c-meta">${TOL}<span class="fouls"></span></div></div>`;
}

const B = `<div class="b-box">
    <div class="b-rows">${TEAM_ORDER.map(bRow).join('')}</div>
    <div class="b-side"><span class="per"></span><span class="time num"></span></div>
  </div>
  <div class="b-info tab"><i class="dot"></i><span class="txt"></span></div>`;

const C = `<div class="c-banner tab"><span class="txt"></span></div>
  <div class="c-row">${cSlot('away')}<div class="c-center"><span class="per"></span><span class="time num"></span></div>${cSlot('home')}
    <div class="c-event"><div class="fill"><span class="txt"></span></div></div>
    <div class="c-note" data-side="none"><div class="in"><i class="sweep"></i><span class="txt"></span></div></div></div>`;

export const SKELETON: Record<Design, string> = { b: B, c: C };

export function pipsHTML(s: BasketballState, team: Team): string {
	const t = s.scores[team];
	const tot = timeoutTotals(s);
	const row = (left: number, total: number, cls: string): string =>
		Array.from({ length: total }, (_, i) => `<i class="${cls}${i < left ? '' : ' used'}"></i>`).join('');
	return row(t.to60, tot.to60, 'p60') + row(t.to30, tot.to30, 'p30');
}

// circle in the team color, same box as the logo: a short name of up to 4 letters, or the first 3 of a longer one
function monogram(t: TeamInfo): HTMLElement {
	const el = document.createElement('span');
	el.className = 'logo mono';
	el.style.background = t.color;
	const txt = document.createElement('b');
	txt.textContent = t.short.length === 4 ? t.short : t.short.slice(0, 3);
	txt.classList.toggle('four', t.short.length === 4);
	el.append(txt);
	return el;
}

// hub paths ('/logos/...'); '//host' and '/\host' would reach another host
const isHubPath = (url: string): boolean => /^\/(?![/\\])/.test(url);
// browser-local images from the setup page preview; never the network
const isLocalImage = (url: string): boolean => /^(blob:|data:image\/)/i.test(url);

// URL parsing strips tabs and line breaks, so '/\t/host' would become '//host'
export const isLogoUrl = (url: string): boolean => !/[\t\r\n]/.test(url) && (isHubPath(url) || isLocalImage(url));

// the team logo, or the monogram when there is none, it is not allowed, or it fails to load (never a broken image)
export function logoEl(t: TeamInfo, version: string): HTMLElement {
	if (!t.logo || !isLogoUrl(t.logo)) return monogram(t);
	const img = document.createElement('img');
	img.className = 'logo';
	img.alt = '';
	img.addEventListener('error', () => img.replaceWith(monogram(t)), { once: true });
	// the version defeats the image cache for hub logos (blob and data URLs are unique)
	img.src = isHubPath(t.logo) ? `${t.logo}${t.logo.includes('?') ? '&' : '?'}v=${version}` : t.logo;
	return img;
}
