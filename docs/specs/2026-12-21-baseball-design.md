# Branham scorebug: baseball and softball design

Date: December 20, 2026
Status: draft for the user's review
Extends: `docs/specs/2026-12-20-scorebug-build-design.md` (basketball) and `docs/specs/2026-12-21-soccer-design.md` (soccer, which made the system multi-sport). Everything this document does not cover follows those two.
Visual and behavioral source of truth: `mockups/baseball-prototype.html` (approved by the user, December 20, 2026), with the two-color-line rule below applied on top of it.
Rules reference: `docs/specs/sports/baseball-rules.md`.

Calls I made that the user has not ruled on are marked "(my call)".

## Intent

Branham streams baseball and fast-pitch softball in the spring (CCS softball games start February 22, 2027). The two games have the same shape on screen, so one bug serves both, with a Baseball or Softball mode that changes the rule presets, the pitch limit and the ball color. The operator works pitch by pitch, as the prototype does: Ball, Strike and Foul presses keep the count, play buttons move runners and outs, and the bug works out the half-inning, the line score and the end of the game. There is no clock.

## Decided by the user

- All three new sports follow the soccer approach: the sport is picked on the setup page, the game pack carries it, and loading a pack switches the bug, the dock and the Stream Deck keys. When a pack of another sport loads, the plugin switches the Stream Deck to that sport's profile on its own, never at startup. Keys use the pending player name typed in the dock.
- Two designs, B and C, as the prototype shows them; same platform rules as basketball.
- **Setup page (December 20, 2026):** the Sport dropdown lists Basketball, Soccer, Football, Volleyball and Baseball, one entry each. Football and Baseball then show a second dropdown for the mode (Football or Flag football; Baseball or Softball), defaulting to Football and Baseball; the mode travels in the game pack and the preview switches with it.
- **Build order (December 20, 2026, replaces the earlier one-after-another order):** volleyball, baseball and football are built at the same time, each on its own branch, after one shared groundwork step. The branches merge in the order volleyball, baseball, football, and ship as one release, plugin 1.2.
- **Pitch by pitch (December 20, 2026):** baseball and softball are entered pitch by pitch, as in the approved prototype; there is no lighter runs-and-outs mode.
- **League rules (December 20, 2026):** BVAL's regular-season run-rule and extra-inning tiebreaker numbers were not found published, so the bug ships with the CIF/CCS defaults below, editable per game on the setup page.
- **No two-color lines (December 20, 2026).** Team elements use one solid team color. The accent color never appears as a line, stripe, edge or underline beside the team's main color. There is no short-name underline anywhere, and pips (here the out dots) are white: solid white for an out, dim white otherwise. See "What the bug shows".

## Groundwork shared by the new sports

The groundwork is described in `docs/specs/2026-12-21-volleyball-design.md` under "Groundwork shared by the new sports": partial handler maps and a reducer table, shared pending-name helpers, shared `M:SS` text, version 2 packs dispatched on `sport`, per-sport shape checks and restore steps, a generic `strip` event whose text the reducer writes, keys that name their own sport with a dry-run press for the new sports, and per-sport files behind shared tables for the bug, the dock and the setup page. The groundwork plan (`docs/superpowers/plans/2026-12-21-sports-groundwork.md`) lays it before any of the three starts.

## Approaches considered

### How much the operator enters

1. **Pitch by pitch (chosen by the user, as the prototype).** The count, outs and runners come from Ball, Strike, Foul and play presses; forced runners move on their own; the third out ends the half. The bug looks like a broadcast bug and the line score fills itself in. It asks the most of a lone operator.
2. **Runs and outs only.** One press per run and per out; no count or runners. Much less work, but the bug loses the diamond and the count, which the user approved.
3. **Score only, by inning.** Least work; looks like a scoreboard graphic, not a broadcast bug.

The user chose pitch by pitch. An operator who cannot keep up can leave the count alone and use Out and Run presses; the bug still reads correctly.

### How softball fits

1. **A mode inside one sport (chosen, as the prototype).** `sport: 'baseball'` with `rules.mode: 'baseball' | 'softball'`. One state, one bug, one key profile; the mode loads its preset and the ball color.
2. **A separate sport.** Duplicates every module for a handful of rule differences.

On the setup page the mode is a second dropdown that appears when Baseball is the sport (user decision, above).

## Design

### Game state

`BaseballState` joins the union with `sport: 'baseball'` and the shared core. The core clock is kept and never runs (my call: no special case in the hub or the clock key). It adds:

- `rules: BaseballRules` = `{ mode: 'baseball' | 'softball'; gameType: 'regular' | 'playoff'; innings; rr1Runs; rr1Inn; rr2Runs; rr2Inn; tbInn; pitchLimit; autoLine: boolean }`. A run rule ends the game when a team leads by `rrRuns` after `rrInn` innings (half an inning sooner when the home team leads); 0 runs turns a run rule off. `tbInn` 0 means no tiebreaker. Presets (CCS numbers, from the prototype):

  | | Regular season | Playoff |
  |---|---|---|
  | Baseball | 10 after 5; no second rule; no tiebreaker; pitch limit 110 | same |
  | Softball | 10 after 5; 15 after 3; no tiebreaker; no pitch limit | same, tiebreaker from the 10th |

  Ranges (my call): innings 1-12, run margins 0-30, run-rule innings 1-12, tiebreaker inning 0-15, pitch limit 0-200.
- `inning`, `half: 'top' | 'bottom'`, `phase: 'play' | 'break' | 'final'`; `balls`, `strikes`, `outs`; `bases: [first, second, third]` as booleans.
- `scores[team]` = `{ line: number[]; hits; errors; pitcher: { name; pitches } }`. Runs are the sum of the line.
- `endedBy`: why the game ended (`run`, `walkoff`, `reg`, `called`), for the FINAL strip.
- `line: { on: boolean; until: number | null }`: the line score is showing, until a hub time when the hub shows it for a while (my call: like the note, so a reload never loses or replays it).
- `pending: Record<Team, string>`: the name typed in the dock's Player box.

Saved state keeps `version: 1`. On restore the line score comes back hidden, like the note.

### Rules the hub applies

All from the prototype:

- **Pitches:** Ball adds a ball; the fourth is a walk. Strike adds a strike; the third is a strikeout. Foul adds a strike only below two. "Called strike 3" is a strikeout looking. Every pitch and every play except an intentional walk counts a pitch for the fielding team's pitcher.
- **Plays:** single, walk, intentional walk, hit by pitch and reaching on an error put the batter on first and push forced runners up; a runner forced home scores. A double puts the batter on second and a runner from first on third; a triple puts the batter on third; other runners are cleared, and the operator adds their runs with Run +1 and fixes the bases by hand if needed. A home run scores the batter and every runner. Hits and errors count for the batting and fielding team.
- **Outs:** the third out ends the half: bases and count clear and the phase becomes the break (MID or END). A pitch or play pressed during the break starts the next half first.
- **Next half:** if the game is over it goes to FINAL instead. Over means a run rule applies (checked after the top when the home team leads, after the bottom either way), or regulation is done (the home team leads after the top of the last inning, or anyone leads after a complete last inning or extra inning).
- **Walk-off:** in the bottom of the last inning or later, the game is over the moment the home team leads. The dock says "Walk-off: Branham leads. Press Final."; the operator presses Final.
- **Tiebreaker:** a half that starts at or after `tbInn` starts with a runner on second and shows "TIEBREAKER · RUNNER ON 2ND".
- **Final** goes to FINAL from anywhere; Back a half from FINAL returns to the break the game ended at (my call: Undo final, as the prototype's button).
- **Line score:** runs by inning, then R, H and E. A home half never played shows X after FINAL. With `autoLine` it shows for the note time after each half (after the strikeout stamp when one is playing) and with the FINAL strip.
- **Game type or mode change** loads that combination's preset; every field stays editable, as the prototype.

### Actions

Shared actions in baseball: `score { team, delta }` (+1 is a run for that team with its pending name in the strip, -1 removes that team's latest run; other amounts inert), `period { step }` (+1 next half, -1 back a half), `final`, `visible`, `replay`, `design`, `note`, `hideNote`, `nfhs` (reloads the preset for the mode and game type), `resetGame`, `tick` (expires the note and the line score), `loadPack`, `dismissPack`, `player`.

Baseball actions: `pitch { kind: 'ball' | 'strike' | 'foul' | 'looking' }`, `play { kind: 'out' | 'single' | 'double' | 'triple' | 'hr' | 'walk' | 'ibb' | 'hbp' | 'error'; player }`, `countFix { field: 'balls' | 'strikes' | 'outs'; delta }`, `base { index }` (toggles a runner), `clearBases`, `stat { team, key: 'hits' | 'errors', delta }`, `pitches { team, delta }`, `pitchingChange { team, name }`, `showPitcher { team }`, `lineScore { on }` (`null` toggles), `bbSetting { key, value }`.

**Player names:** the dock has one Player box for the batter. It edits the batting team's pending name (my call), and the next play or run for that team uses it and clears it, from the dock or a key. Pitcher names have their own box per team and go with Pitching change.

### Game pack

```json
{ "version": 2, "sport": "baseball", "design": "c", "title": "Branham vs Willow Glen",
  "rules": { "mode": "softball", "gameType": "playoff", "innings": 7, "rr1Runs": 10, "rr1Inn": 5, "rr2Runs": 15, "rr2Inn": 3,
             "tbInn": 10, "pitchLimit": 0, "autoLine": true },
  "teams": { "home": { }, "away": { } } }
```

Missing rules take the preset for the pack's mode and game type. Errors read like soccer's (`version must be 2`, `rules.innings must be 1-12`, `rules.mode must be baseball or softball`, `rules.gameType must be regular or playoff`). An older plugin shows `version must be 1` and changes nothing.

### What the bug shows

- **Game-state block** (B's side cell, C's center block, 300 px wide in C): the inning with a top or bottom arrow, or MID/END and the inning between halves; the base diamond with lit runners; three out dots; the count "2-1". At FINAL it shows "FINAL" or "F/9".
- **Teams:** logo, short name (B) or full name (C), the runs, and a bat marker beside the team at bat.
- **Line score:** under the box in B, above the center block in C.
- **Softball mode** uses the prototype's softball ball color.
- **Two-color rule:** no accent stripe under the C plates; no short-name underline; out dots white (solid for an out, dim otherwise); no accent edge on the callout, the B strip or the note bar; no two-tone markers. Team elements are one solid team color. Accent may still color text.

### Events the bug animates

All timings are the prototype's:

- **Runs:** the score counts up (750 ms) with a 1.35 punch and a flash; a named run gets a strip ("RUN SCORES · 8 J. SMITH", "WALK · RUN SCORES").
- **Home run:** the callout covers the bug for 3000 ms (360 ms wipes) with "HOME RUN" or "GRAND SLAM" letter by letter (55 ms apart); the runs count up as it wipes off (2640 ms) and the strip reads "2-RUN HOME RUN · 8 J. SMITH" or "SOLO HOME RUN".
- **Strikeout:** a K stamps over the game-state block for 1600 ms, backward for a called third strike; a named batter gets "STRIKEOUT · 8 J. SMITH" or "CALLED STRIKEOUT · ...".
- **Third out:** the inning number rises back in as MID or END (420 ms) and the diamond and count fade back (600 ms), after the K stamp when one is playing; then the line score if set to show after each half.
- **New half:** the arrow turns over (380 ms); a tiebreaker half adds its strip.
- **Markers:** a runner, an out or the bat marker that comes on pops in (320 ms).
- **Strips:** hits with a name ("DOUBLE · 8 J. SMITH"; a single, walk or hit by pitch always shows), "PITCHING CHANGE · NOW PITCHING 14 A. LEE", "PITCHING · 14 A. LEE · 47 PITCHES".
- **FINAL:** "FINAL · BRANHAM WINS 5-3", with " · RUN RULE" when a run rule ended it, "FINAL · TIE" for a called tie, plus the line score.
- Entrance, exit, pop-in, idle shine every 25 s, note bar 810 ms in and 5 s hold: as the prototype.

The pitch count is never on the bug except in the pitcher strip (rules reference, my call carried from the prototype).

### Stream Deck keys

| Action | Sports | Settings | Key shows (baseball) | Press (baseball) |
|---|---|---|---|---|
| Score | all | team, amount | short name, runs, "+1"/"-1" | run or remove a run |
| Next Period | all | none | "TOP 4", "NEXT" | next half (FINAL when over) |
| Final (soccer's Final Whistle) | soccer, baseball | none | "FINAL" | FINAL |
| Show/Hide Bug, Note | all | as today | as today | as today |
| Pitch (new) | baseball | ball, strike, foul, called strike 3 | the count, the pitch | the pitch |
| Baseball Play (new) | baseball | out, single, double, triple, home run, walk, intentional walk, hit by pitch, on error | the play, the batting team's short name | the play |
| Base (new) | baseball | 1st, 2nd, 3rd, or clear | lit when a runner is on | toggles the runner (or clears) |
| Count Fix (new) | baseball | ball -1, strike -1, out -1, out +1 | the count or outs | the fix |
| Line Score (new) | baseball | none | SHOWING or HIDDEN | toggles the line score |
| Pitcher (new) | baseball | team | short name, pitch count, gold within 10 of the limit | shows the pitcher strip |

Pitching change and Back a half stay in the dock (my call): a pitching change needs the typed name, and Back a half is a correction. A press that changes nothing (a run -1 at 0, a pitch after FINAL) shows the alert.

**Baseball folder of the "Branham Scorebug" profile (the current key order is in `scripts/deck-profile.mjs`).** Opponent on the left, Branham on the right. Page 2's middle keys form a diamond.

Page 1:

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Row 1 | Opponent Run +1 | Ball | Strike | Foul | Branham Run +1 |
| Row 2 | Out in Play | Single | Double | Triple | Home Run |
| Row 3 | Called Strike 3 | On Error | Show/Hide Bug | Hit by Pitch | Next Half |

Page 2:

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Row 1 | Opponent Run -1 | Out -1 | 2nd Base | Line Score | Branham Run -1 |
| Row 2 | Opponent Pitcher | 3rd Base | Note | 1st Base | Branham Pitcher |
| Row 3 | Intentional Walk | Clear Bases | Page 1 | Final | Strike -1 |

A walk needs no key: the fourth Ball press walks the batter. The plugin switches to this profile when a baseball or softball pack loads over another sport.

### Control panel

From the prototype, top to bottom:

1. Top and the pack banner.
2. **Inning:** "TOP 4"; Next half, Back a half, Final ("Undo final" at FINAL, gold when the game is over); the end note ("Run rule: Branham leads by 10+ after 5. Next half calls Final.", "Walk-off ...", tiebreaker reminder).
3. **Pitch:** the count and outs; Ball, Strike, Foul, Called strike 3; Fix: Ball -, Ball +, Strike -, Strike +, Out -, Out +.
4. **Play** ("WILLOW GLEN at bat"): the Player box; Out in play, Single, Double, Triple, Home run; Walk, Intentional walk, Hit by pitch, On error; Bases 1st, 2nd, 3rd (pressed state) and Clear.
5. **Team cards, away then Branham:** runs with Run +1 and -1; H and E with plus and minus and "6 H, 0 E"; Pitcher box, Pitching change, Show pitcher; the pitch count ("14 A. LEE: 58 pitches, limit 110", gold within 10 and red at the limit) with -1 and +1.
6. **Line score:** Show or Hide, "also shows after each half".
7. Note bar; Game rules (mode, game type, innings, both run rules, tiebreaker inning, pitch limit, line score after each half); Reset game ("Reset runs, hits, errors, count, inning and pitchers? Game rules are kept.").

### Setup page

- The Sport dropdown gains **Baseball**, hint "Baseball and softball need Branham Scorebug plugin 1.2 or newer." A **Mode** dropdown (Baseball, Softball; default Baseball) appears beside it only for Baseball. The mode is written to the pack as `rules.mode`; changing it loads that mode's preset and switches the preview.
- **Rules block:** Game type (Regular season or Playoff; changing it or the sport loads the preset), Innings, Run rule runs and inning, Second run rule runs and inning, Tiebreaker from inning, Pitch limit (baseball), Line score after each half, "Use CCS presets".
- **Level** sets the baseball pitch limit (my call, CIF bylaw 1501): Varsity 110; JV, Frosh-Soph and Freshman 90. Softball has no limit.
- **Preview:** softball over the game still `mockups/backgrounds/softball.webp`, or over a drawn infield where the still is missing (the stills are kept out of git, so the published page draws it); baseball over the prototype's drawn ballpark until a Branham baseball still exists (none was found). Sample: bottom 4, 2-1 count, one out, runners on first and third, Branham 3-2. Buttons: Play entrance, Strike, Single, Home run Branham, Third out, Show line score, Show note, Reset. They run the real reducer on the sample (my call). Key previews: Ball, Strike, Branham run.

### Guide and checklist

- Guide: the key list adds Pitch, Baseball Play, Base, Count Fix, Line Score and Pitcher, and Final for baseball; the profile step names the Baseball folder; a "Running a baseball or softball game" section covers pitch presses, plays and forced runners, fixing runners after a double or triple, the third out and Next half, the run rule and walk-off prompts, the tiebreaker, pitching changes and the pitcher strip, the line score, and Final.
- Checklist: "Sport is Baseball and Mode matches the game (Baseball or Softball)", "Game type matches (softball playoffs add the tiebreaker)", "Run rule and tiebreaker match the league's rules".

## Non-goals

- Lineups, batting order or a batter picker; the Player box is free text.
- Automatic runner advancement beyond forced runners; pitch-by-pitch statistics.
- Pitch limit on air or rest-day tracking; the panel shows the limit only.
- Time limits; suspended-game handling.
- Any change to basketball or soccer behavior.

## Testing

- Unit tests: count, outs, forced runners, half changes, run rules, walk-off, extra innings, tiebreaker, line score cells, presets, the reducer, pack parsing, keys, strip text, the setup model.
- In the browser: both designs against the prototype by measurement, the dock at 320 px, the setup page switch and preview, the package build.
- On the hardware (later): the baseball profile, the profile switch, a scripted half-inning from the Stream Deck only, a restart mid-inning.

## Left to the builder

- Whether baseball CSS lives in its own file and its class names.
- Key icons and the diamond and K art.
- The exact sample used by the preview's "Third out" button.
