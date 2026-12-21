import { PLAYERS_ON_FIELD } from '../../../shared/constants';
import { nextKicker, pkAllowed, soccerPeriods } from '../../../shared/soccer/rules';
import type { HubMeta, SoccerRules, SoccerState, SoccerTeamState, Sport, Team } from '../../../shared/types';

export function cardsLine(t: SoccerTeamState): string {
	return `${t.yellows} yellow, ${t.reds} sent off, playing with ${Math.max(0, PLAYERS_ON_FIELD - t.reds)}`;
}

export function pkLine(t: SoccerTeamState): string {
	if (t.pk.length === 0) return '';
	return `${t.pk.filter((k) => k === 'make').length} of ${t.pk.length}`;
}

// the PKs row: playoff games only; live for both teams until the shootout is decided
export function pkControls(s: SoccerState, team: Team): { show: boolean; enabled: boolean; up: boolean } {
	const show = s.rules.gameType === 'playoff';
	const enabled = show && pkAllowed(s, team);
	return { show, enabled, up: enabled && nextKicker(s) === team };
}

export function periodOptions(r: SoccerRules): [string, string][] {
	return soccerPeriods(r).map((p) => [p.id, p.label]);
}

export function packLine(meta: HubMeta, loaded: Sport): string | null {
	const sport = meta.pendingPack ? meta.pendingSport : null;
	return sport && sport !== loaded ? `This switches the scorebug to ${sport}.` : null;
}

// the hub refuses rules that drop the current period; the panel checks first and says why
export function refusedRules(s: SoccerState, rules: SoccerRules): string | null {
	if (soccerPeriods(rules).some((p) => p.id === s.period)) return null;
	const current = soccerPeriods(s.rules).find((p) => p.id === s.period);
	return `Not changed: the game is in ${current?.label ?? s.period}, and that change would remove that period.`;
}

export interface BoxView {
	text: string;
	focused: boolean;
	was: string;
	pending: string;
}

// the Player box follows the hub, but typing is left alone unless a goal or card just used that same name
export function boxText({ text, focused, was, pending }: BoxView): string {
	if (!focused) return pending;
	return pending === '' && text === was ? '' : text;
}
