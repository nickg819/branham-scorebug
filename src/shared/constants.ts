import type { Design, Rules, SoccerRules, TeamInfo } from './types';

export const HUB_PORT = 41530;

// what the operator sees; the packs keep the letters
export const DESIGN_NAMES: Record<Design, string> = { c: 'Large, Bottom 1/3', b: 'Small, Upper Left' };

// Note bar: showing takes NOTE_IN_MS, then holds NOTE_HOLD_MS, then plays in reverse
export const NOTE_IN_MS = 810;
export const NOTE_HOLD_MS = 5000;
export const NOTE_UP_MS = NOTE_IN_MS + NOTE_HOLD_MS;

// NFHS: 4 x 8 min, 4 min OT, 3 x 60s + 2 x 30s timeouts, +1 60s per OT, bonus at 5th team foul
export const NFHS: Rules = { periods: 4, periodMin: 8, otMin: 4, to60: 3, to30: 2, otTimeouts: 1, bonusAt: 5, foulReset: 'quarter' };

// note bars and the default visitors when no team color applies
export const NEUTRAL_COLORS = { color: '#4a4d5a', dark: '#2a2c33', accent: '#ffffff' };

export const BRANHAM: TeamInfo = { name: 'BRANHAM', short: 'BHS', color: '#151d41', dark: '#0b1029', accent: '#ffffff', logo: '/logos/home.png' };

// NFHS soccer: 2 x 40 min, 10 min halftime, two 10 min overtimes
export const SOCCER_NFHS: SoccerRules = { gameType: 'regular', halfMin: 40, htMin: 10, otMin: 10, otPeriods: 2 };
export const GOAL_MS = 3000;
export const WIPE_MS = 360;
export const PLAYERS_ON_FIELD = 11;
