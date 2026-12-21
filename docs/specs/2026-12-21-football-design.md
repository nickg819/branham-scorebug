# Branham scorebug: football and flag football design

Date: December 20, 2026
Status: draft for the user's review
Extends: `docs/specs/2026-12-20-scorebug-build-design.md` (basketball) and `docs/specs/2026-12-21-soccer-design.md` (soccer, which made the system multi-sport). Everything this document does not cover follows those two.
Visual and behavioral source of truth: `mockups/football-prototype.html` (approved by the user, December 20, 2026), with the two-color-line rule below applied on top of it.
Rules reference: `docs/specs/sports/football-rules.md`.

Calls I made that the user has not ruled on are marked "(my call)".

## Intent

Branham streams 11-player football and girls flag football, both in the fall. Both games look the same on screen: four timed quarters, a ball that one team has, a down and a distance, scores in 6, 2 and 1 point steps. One bug serves both, with a Football or Flag football mode that changes the field (100 or 80 yards), the line to gain (10 yards or the next zone line), the tries, kicking, and the running-clock rule. The down and distance is the hero of the bug. The operator enters plays in the dock (gains, spots, penalties) and uses the Stream Deck for scores, timeouts, the clock, the flag, downs, tries and turnovers.

## Decided by the user

- All three new sports follow the soccer approach: the sport is picked on the setup page, the game pack carries it, and loading a pack switches the bug, the dock and the Stream Deck keys. When a pack of another sport loads, the plugin switches the Stream Deck to that sport's profile on its own, never at startup. Keys use the pending player name typed in the dock.
- Two designs, B and C, as the prototype shows them; same platform rules as basketball.
- The play clock is not shown (rules reference, decided with the prototype).
- **Setup page (December 20, 2026):** the Sport dropdown lists Basketball, Soccer, Football, Volleyball and Baseball, one entry each. Football and Baseball then show a second dropdown for the mode (Football or Flag football; Baseball or Softball), defaulting to Football and Baseball; the mode travels in the game pack and the preview switches with it.
- **Build order (December 20, 2026, replaces the earlier one-after-another order):** volleyball, baseball and football are built at the same time, each on its own branch, after one shared groundwork step. The branches merge in the order volleyball, baseball, football, and ship as one release, plugin 1.2.
- **League rules (December 20, 2026):** BVAL's regular-season running-clock and overtime numbers were not found published, so the bug ships with the CIF/CCS defaults below, editable per game on the setup page.
- **Down bar hide toggle (December 20, 2026):** down and distance stays as approved, plus a Stream Deck key and a dock button that hide and show the down-and-distance cell in both designs (B's down bar, C's down cell). The setting is kept in the hub's state and survives a restart. See "Hiding the down bar".
- **No two-color lines (December 20, 2026).** Team elements use one solid team color. The accent color never appears as a line, stripe, edge or underline beside the team's main color. There is no short-name underline anywhere, and timeout pips are white for every team: solid white for a timeout left, dim white for one used. See "What the bug shows".

## Groundwork shared by the new sports

The groundwork is described in `docs/specs/2026-12-21-volleyball-design.md` under "Groundwork shared by the new sports": partial handler maps and a reducer table, shared pending-name helpers, shared `M:SS` text, version 2 packs dispatched on `sport`, per-sport shape checks and restore steps, a generic `strip` event whose text the reducer writes, keys that name their own sport with a dry-run press for the new sports, and per-sport files behind shared tables for the bug, the dock and the setup page. The groundwork plan (`docs/superpowers/plans/2026-12-21-sports-groundwork.md`) lays it before any of the three starts.

## Approaches considered

### Ball position

1. **Yards from the offense's own goal line (chosen, as the prototype).** The hub keeps `p` (0 to the field length) and the line to gain, and works out the spot text ("WG 35", "MIDFIELD"), the distance, first downs, turnovers on downs and penalty enforcement (half the distance to the goal). One gain entry per play keeps the hero right.
2. **Typed text.** The operator types "3RD & 4" and "WG 35" each play. Simple code, but every play needs two edits, and nothing catches a first down or a turnover on downs.
3. **Play-by-play engine** (punts, returns, kick distances). Far beyond what one operator can feed.

### Flag football

1. **A mode inside football (chosen, as the prototype).** `sport: 'football'` with `rules.mode: 'football' | 'flag'`. One state, bug and key profile; the mode picks the field, tries, foul list and defaults. On the setup page the mode is a second dropdown that appears when Football is the sport (user decision, above).
2. **A separate sport.** Duplicates every module for differences that are all data.

### Penalties

1. **Enforced by the hub (chosen, as the prototype):** previous-spot enforcement with half the distance, automatic first down and loss of down from the foul list, and the strip names the call.
2. **Strip only:** the operator moves the ball by hand. Fewer rules to get wrong, more typing during a stoppage.

## Design

### Game state

`FootballState` joins the union with `sport: 'football'` and the shared core (the core clock is the game clock). It adds:

- `rules: FootballRules` = `{ mode: 'football' | 'flag'; qtrMin; htMin; toPerHalf; otTimeouts; overtime: boolean; otSpot; twoPtFrom; mercyPts; mercyFrom: 'q4' | 'h2' | 'last2' }`. CIF defaults (prototype):
  - Football: `{ mode: 'football', qtrMin: 12, htMin: 15, toPerHalf: 3, otTimeouts: 1, overtime: true, otSpot: 10, twoPtFrom: 0, mercyPts: 35, mercyFrom: 'q4' }`.
  - Flag: `{ mode: 'flag', qtrMin: 12, htMin: 5, toPerHalf: 3, otTimeouts: 1, overtime: true, otSpot: 20, twoPtFrom: 3, mercyPts: 28, mercyFrom: 'last2' }`.
  - Ranges (my call): quarter 1-15 minutes, halftime 1-30, timeouts per half 0-5, per overtime 0-3, overtime start 1-25 yards, 2-point try required from overtime 0-10 (0 never), running-clock margin 0-99 (0 off).
- `period`: `Q1`, `Q2`, `HT`, `Q3`, `Q4`, `OT1`, `OT2` and on (up to `OT20`), `FT`. Labels `1ST QTR` to `4TH QTR`, `HALFTIME`, `OT`, `2OT`, `FINAL`.
- `scores[team]` = `{ score, to }` (timeouts left in this half or overtime period).
- `ball` = `{ off: Team; p: number; ltg: number; down: 1 | 2 | 3 | 4; phase: 'kickoff' | 'downs' | 'freekick' | 'try1' | 'try2' }`.
- `flag: boolean` (a flag is down), `rc: { mode: 'auto' | 'on' | 'off'; latched: boolean }`, `lastScorer: Team | null` (for the flag comeback), `pending: Record<Team, string>`.
- `downBar: boolean`: the down-and-distance cell is shown (true by default). Reset game keeps it, as it keeps the design (my call).

Saved state keeps `version: 1`; restore works as for every sport (clock paused, note hidden) and keeps `downBar`.

### The field

| | Football | Flag football |
|---|---|---|
| Field | 100 yards; midfield shows "50" | 80 yards; midfield shows "MIDFIELD" |
| Line to gain | 10 yards from the series start, or the goal | The next zone line ahead (20, 40, 60, goal) |
| Each half and after a score | Kickoff | Snap from the offense's own 14 |
| Tries | PAT (1) and 2-PT TRY, both from the 3 | 1-PT TRY from the 3, 2-PT TRY from the 10 |
| After a safety | FREE KICK from the 20 | SAFETY KICK from the 20 |
| Kicking | Field goals | None (CIF) |

- **Spot text:** the half the ball is in and the yard line, from the offense's view ("BHS 22" in its own half, "WG 35" in the other).
- **Down text:** "3RD & 4"; "& GOAL" when the line to gain is the goal line. A partial yard rounds up.
- **Gain:** moves the ball (negative for a loss, kept between the 1-yard lines). Reaching the line to gain is a first down; otherwise the next down; after 4th down, a turnover on downs.
- **Possession change** (turnover, manual): the other team's series starts where the ball is, seen from its side.

### Periods and the clock

- **Countdown** from the quarter length; holds at 0:00 with no event, as soccer (the officials end a period). `M:SS`, part seconds round up.
- **Next period:** Q1 → Q2 → HT → Q3 → Q4. From Q4 or an overtime: tied with overtime on → the next overtime; otherwise FINAL. Overtime periods are untimed: the clock cell shows "OVERTIME" over "OT" or "2OT". The period dropdown lists the overtime periods reached so far, for corrections.
- **Entering a period** stops the clock and sets it to the period's length (0 for untimed). Timeouts reset at Q1, Q3 and every overtime period. Q1 and Q3 start with a kickoff (football) or a snap from the own 14 (flag). An overtime starts a goal-to-go series at the opponent's `otSpot`. The flag is cleared. Entering FINAL sends `final`.
- **Timeouts** stop the clock.
- **Running clock:** in Auto, it latches the first time the margin reaches `mercyPts` in a play period in the 4th quarter (`q4`), the 2nd half (`h2`) or the final 2:00 of the 4th quarter (`last2`), and stays on even if the margin shrinks. On forces it; Off turns it off; switching back to Auto re-checks from now. The hub checks after every action and on every tick (the final-2:00 trigger depends on time). The bug shows RUNNING CLOCK under the clock; the operator still starts and stops the clock to match the stadium clock.
- **Two-minute timeout** (flag): in the 2nd or 4th quarter, stops the clock and shows "2:00 TIMEOUT".

### Scoring

- **Touchdown:** 6 points; the scoring team's try follows (2 points required from overtime `twoPtFrom`); the flag clears.
- **Field goal** (football only): 3 points, then a kickoff by the scoring team.
- **Safety:** 2 points to the defense; the team scored upon kicks from its own 20.
- **Try:** the operator can switch 1 or 2 points before the result. Good adds the points; either result moves on to the kickoff (football) or the other team's snap from its own 14 (flag).
- **Comeback possession** (flag, NFHS 2026-27): after its score and try, a team that is still trailing may keep the ball at its own 20 on 4th down.
- **Adjust:** +1 and -1 correct a score with no animation.

### Actions

Shared actions in football: `score { team, delta }` (+1/-1 adjust only; other amounts inert), `teamTimeout`, `teamTimeoutBack`, `clockToggle`, `clockSet`, `clockNudge` (timed periods only, clamped to the period), `period { step }`, `visible`, `replay`, `design`, `note`, `hideNote`, `nfhs` (loads the mode's CIF defaults; the dock calls it "Use CIF rules"), `resetGame`, `tick`, `loadPack`, `dismissPack`, `player`.

Football actions: `touchdown { team, player }`, `fieldGoal { team, player }`, `safety { team, player }`, `tryKind { points }`, `tryResult { good, player }`, `possession { team }`, `down { down }`, `toGo { yards }`, `spot { side, yard, first }`, `gain { yards }`, `firstDown`, `nextDown`, `turnover { kind: 'interception' | 'fumble' }`, `kickoff`, `otSeries`, `comeback`, `flag { on }` (`null` toggles), `penalty { result: 'enforce' | 'declined' | 'offsetting' | 'pickedUp'; name; yards; team; effect: 'none' | 'af' | 'lod' }`, `twoMinute`, `runningClock { mode }`, `setQuarter { id }`, `footballSetting { key, value }`, `footballMode { mode }` (loads that mode's CIF defaults and puts the ball on a legal spot, as the prototype), `downBar { on }` (`null` toggles; no strip).

A score's player name follows soccer: the action's own name, else the team's pending name, then the pending name clears.

### Game pack

```json
{ "version": 2, "sport": "football", "design": "c", "title": "Branham vs Willow Glen",
  "rules": { "mode": "flag", "qtrMin": 12, "htMin": 5, "toPerHalf": 3, "otTimeouts": 1, "overtime": true,
             "otSpot": 20, "twoPtFrom": 3, "mercyPts": 28, "mercyFrom": "last2" },
  "teams": { "home": { }, "away": { } } }
```

Missing rules take the CIF defaults for the pack's mode. Errors read like soccer's (`version must be 2`, `rules.mode must be football or flag`, `rules.qtrMin must be 1-15`, `rules.mercyFrom must be q4, h2 or last2`, `rules.overtime must be true or false`). An older plugin shows `version must be 1` and changes nothing.

### What the bug shows

- **B:** the box with the away row over the Branham row (logo, short name, timeout pips, the possession football, the score on paper), the clock cell at the end (quarter over time, RUNNING CLOCK when on), and the down bar under both rows (down and distance at the left, "BALL ON WG 35" at the right). The down bar collapses in breaks.
- **C:** angled plates (logo breaking out above, name, possession football, score) with timeout pips on a dark strip under each plate, the center clock block, and the down cell standing on top of the clock block ("3RD & 4" and "WG 35"). The down cell lifts above the note bar while it shows.
- **Hiding the down bar:** see below.
- **Event layer over the down cell:** FLAG in yellow while a flag is down; TIMEOUT in the team's color for 4 s; 1ST DOWN in the offense's color for 1.6 s; 2:00 TIMEOUT for 4 s.
- **Two-color rule:** no accent stripe under the C plates; no short-name underline; timeout pips white for both teams (solid white left, dim white used); no accent edge on the callout, the B strip, the note bar or the event layer; C's down-cell top edge is plain white for every offense (my call: the prototype switched between the team color and its accent; white keeps one color and reads on the dark clock block). Accent may still color text (the callout's team name).

### Hiding the down bar

When the operator cannot keep down and distance current, the Down Bar key or the dock's Down bar button hides it. Everything else on the bug stays where its size and position rules put it (my call on the motion, reusing the prototype's own):

- **B:** the down bar closes as it does in a break: its height animates to 0 under the rows with the prototype's break collapse, the box keeps its left and top (64, 52), and its bottom edge moves up by the bar's 46 px. Showing it again reverses the motion.
- **C:** the down cell drops behind the clock block with the reverse of its entrance rise; the plates and the clock block do not move. While hidden it no longer lifts above the note bar.
- **Events while hidden:** FLAG, TIMEOUT, 1ST DOWN and 2:00 TIMEOUT still appear: the cell (or bar) opens for the event's length with the event layer showing, then closes again (my call: a flag is news even when the down is not).
- The setting is game state, not part of the pack: a new game pack starts with it shown.

### Events the bug animates

All timings are the prototype's:

- **Touchdown, field goal, safety:** the callout in the scoring team's colors covers the bug for 3000 ms (360 ms wipes) with the word letter by letter (55 ms apart) and the team name; at 2640 ms the score counts up (750 ms), punches (1.35) and flashes, and the strip reads "TOUCHDOWN · 8 J. SMITH" (the team name without a player). A second score during a callout restarts it with the newest score. A score while the bug is hidden updates the score only.
- **Try good:** no callout; the score counts up with the strip "PAT GOOD · 8 J. SMITH" or "2-POINT TRY GOOD · ...". No good: "PAT NO GOOD · WILLOW GLEN" or "2-POINT TRY FAILED · WILLOW GLEN".
- **Down and distance change:** the new text rises in (320 ms).
- **Possession change:** the football pops in beside the new offense (520 ms); turnovers add "INTERCEPTION · BRANHAM BALL", "FUMBLE RECOVERED · ...", "TURNOVER ON DOWNS · ...", "COMEBACK POSSESSION · WILLOW GLEN KEEPS THE BALL".
- **Timeout:** the used pip flashes; TIMEOUT over the down cell; "WILLOW GLEN · 2 TIMEOUTS LEFT".
- **Penalties** (with a drawn flag glyph): "PENALTY · HOLDING · WILLOW GLEN · 10 YARDS", "PENALTY DECLINED · HOLDING · WILLOW GLEN", "OFFSETTING PENALTIES · REPLAY THE DOWN", "FLAG PICKED UP".
- **Running clock:** "RUNNING CLOCK · 35-POINT RULE" in the leader's color when it latches; "RUNNING CLOCK" when the operator turns it on.
- **Two-minute timeout:** "TWO-MINUTE TIMEOUT".
- **FINAL:** "FINAL · BRANHAM WINS" in the winner's color, "FINAL · TIE" neutral.
- Entrance and exit (B's down bar text slides in with the rows; C's down cell rises at 700 ms), pop-in (logos, pips, possession ball, score count-up), idle shine every 25 s, note bar 810 ms in and 5 s hold: as the prototype.

### Stream Deck keys

| Action | Sports | Settings | Key shows (football) | Press (football) |
|---|---|---|---|---|
| Score | all | team, amount | short name, score, "+1"/"-1" | adjust; other amounts inert ("USE +1/-1") |
| Timeout | basketball, volleyball, football | team | short name, timeouts left | `teamTimeout` |
| Game Clock | all | none | the clock, green running, red stopped; "OT" in overtime | start or stop |
| Clock Adjust | soccer, football | amount | the clock and the amount | nudges |
| Next Period | all | none | the period, "NEXT" | next period |
| Show/Hide Bug, Note | all | as today | as today | as today |
| Football Score (new) | football | team; touchdown, field goal, safety | short name, score, "TD"/"FG"/"SAFETY" | the score; field goal shows "NO FG" in flag |
| Try (new) | football | good or no good | "PAT" or "2-PT", "GOOD"/"NO GOOD"; dim outside a try | the try result |
| Downs (new) | football | next down or first down | "3RD & 4" and the spot | next down, or a first down at the spot |
| Flag (new) | football | none | yellow "FLAG DOWN", or "FLAG" | throws or clears the flag (no strip) |
| Turnover (new) | football | interception, fumble, or possession only | the new offense's short name | the turnover |
| Series (new) | football | kickoff, start OT series, comeback | the series | kickoff (football), OT series (in overtime), comeback (flag) |
| Two-Minute (new) | football (flag) | none | "2:00 TO" | the two-minute timeout (flag, 2nd or 4th quarter) |
| Down Bar (new) | football | none | "DOWN BAR", "SHOWN" or "HIDDEN" | hides or shows the down-and-distance cell |

Penalty enforcement, gains, spots, the down number and the distance stay in the dock (my call): each needs a typed number or a choice from the foul list. A press that changes nothing (a try result outside a try, a field goal in flag football) shows the alert.

**Football folder of the "Branham Scorebug" profile (the current key order is in `scripts/deck-profile.mjs`)** (football and flag football). Away keys on the left, Branham on the right.

Page 1:

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Row 1 | Away Touchdown | Away Timeout | Game Clock | Home Timeout | Home Touchdown |
| Row 2 | Away Field Goal | Next Down | Flag | First Down | Home Field Goal |
| Row 3 | Try Good | Try No Good | Show/Hide Bug | Turnover (interception) | Next Period |

Page 2:

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Row 1 | Away Safety | Clock -1m | Kickoff | Clock +1m | Home Safety |
| Row 2 | Away Score -1 | Clock -1s | Note | Clock +1s | Home Score -1 |
| Row 3 | Fumble Lost | Two-Minute Timeout | Page 1 | Comeback | Down Bar |

Page 1 has no free key, so Down Bar takes page 2's last key, which the first draft of this layout gave to Possession (my call): a possession change after a punt or kick also needs the new spot, which is entered in the dock, so Possession moves to the dock with it. In flag mode the field goal and kickoff keys show their inert faces; two-minute and comeback work only in flag mode. The plugin switches to this profile when a football or flag football pack loads over another sport.

### Control panel

From the prototype, top to bottom:

1. Top and the pack banner (sport-switch line).
2. **Clock and quarter:** clock face, Start/Stop (disabled in untimed periods), -1m, -1s, +1s, +1m; Set clock ("6:42" or "6"); Quarter dropdown and Next period; Two-minute timeout (flag); Running clock Auto/On/Off and its state line ("Starts at a 35-point lead from the 4th quarter (lead now 21)").
3. **Ball and downs:** the situation line ("BRANHAM BALL · 3RD & 4 AT WG 35"); Offense; Down 1st-4th and To go; Ball on (side and yard line), Set spot, 1st down here; Gain (yards) and Next down; Turnover: Interception, Fumble lost; Series: Kickoff (football), Start OT series, Comeback (flag); Try 1 pt/2 pts, Good, No good; Down bar Shown/Hidden; the hint for the mode.
4. **Flag:** Flag thrown (a toggle that turns yellow); Call (the mode's foul list with yards and effects, plus "Other"); name and yards; Against; Enforce, Declined, Offsetting, Picked up.
5. **Team cards, away then Branham:** score with +1 and -1; Touchdown +6, Field goal +3 (football), Safety +2; Player box (22 characters, the pending name); Timeouts "2/3", Timeout, Give back.
6. Note bar; Game rules (Football/Flag football, quarter minutes, halftime minutes, timeouts per half and per overtime, tied after the 4th quarter, overtime start, 2-point try required from overtime, running-clock margin and when, Use CIF rules); Reset game ("Reset scores, timeouts, ball, quarter and clock? Game rules are kept.").

It fits the 320 to 400 px dock; rows wrap.

### Setup page

- The Sport dropdown gains **Football**, hint "Football and flag football need Branham Scorebug plugin 1.2 or newer.". A **Mode** dropdown (Football, Flag football; default Football) appears beside it only for Football. The mode is written to the pack as `rules.mode`.
- **Rules block:** the Game rules fields above, with "Use CIF defaults" loading the mode's defaults; changing the Mode dropdown loads that mode's CIF defaults, as the prototype does, and switches the preview (background, field, faces). The page keeps each sport's rules while switching sports.
- **Preview:** football over the game still `mockups/backgrounds/football.webp`, flag over `mockups/backgrounds/flag-football.webp`, or over a drawn field where a still is missing (the stills are kept out of git, so the published page draws the field). Sample (prototype): 2nd quarter, 6:42, Branham 14, Willow Glen 10, Branham ball, 3rd & 4 on the Willow Glen 35, Branham two timeouts left. Buttons: Play entrance, Touchdown opponent, Touchdown Branham, Flag, First down, Show note, Reset. They run the real reducer on the sample and play its events (my call). Key previews: Opponent touchdown, Branham touchdown, Next down.

### Guide and checklist

- Guide: the key list adds Football Score, Try, Downs, Flag, Turnover, Series, Two-Minute and Down Bar; the profile step names the Football folder; a "Running a football game" section covers entering each play's gain in the dock, first downs and 4th down, setting the spot after a punt or kick, scores and tries, timeouts, the flag and penalties, overtime series, the running clock, hiding the down bar when down and distance cannot be kept up, and the flag-football differences (zone lines, tries, no kicking, comeback, two-minute timeout).
- Checklist: "Sport is Football and Mode matches the game (Football or Flag football)", "Running clock and overtime rules match the league's", "Ball and offense are set before the opening kickoff or snap".

## Non-goals

- The play clock.
- Punt, kick and return distances; drive charts; statistics.
- A two-minute warning in tackle football (NFHS has none).
- Automatic effects for fouls not on the list (the operator types name and yards).
- Any change to basketball or soccer behavior.

## Testing

- Unit tests: spot and down text for both fields, gains, first downs, turnovers on downs, possession changes, penalty enforcement, tries, periods and overtime, timeouts, the running-clock latch (including the final-2:00 trigger on a tick), the reducer, pack parsing, keys, strip text, the setup model.
- In the browser: both designs and both modes against the prototype by measurement, the dock at 320 px, the setup page switch and preview, the package build.
- On the hardware (later): the football profile, the profile switch, a scripted drive with a touchdown and try from the Stream Deck plus the dock, a restart mid-quarter.

## Left to the builder

- Whether football CSS lives in its own file and its class names.
- Key icons and the football and flag glyph art.
- How the dock lays out the Ball and downs card at 320 px, as long as every control the prototype has is there.
