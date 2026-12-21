# Branham scorebug: volleyball design

Date: December 20, 2026
Status: draft for the user's review
Extends: `docs/specs/2026-12-20-scorebug-build-design.md` (basketball) and `docs/specs/2026-12-21-soccer-design.md` (soccer, which made the system multi-sport). Everything this document does not cover follows those two.
Visual and behavioral source of truth: `mockups/volleyball-prototype.html` (approved by the user, December 20, 2026), with the two-color-line rule below applied on top of it.
Rules reference: `docs/specs/sports/volleyball-rules.md`.

Calls I made that the user has not ruled on are marked "(my call)".

## Intent

Branham streams girls volleyball in the fall and boys volleyball in the spring, both under NFHS rules with CIF rally scoring. The operator runs a volleyball match the way they run basketball and soccer: pick the sport on the setup page, make a game pack, load it from the OBS dock, and drive the bug from the Stream Deck. Volleyball has no game clock. The operator's main job is one press per rally: a point for the team that won it. The bug works out the serve, set point, match point, set and match results from those presses.

## Decided by the user

- Varsity matches are best of 5 and JV matches are best of 3; both deciding sets go to 15. The setup page offers a Varsity/JV level that sets the match format, and the format stays editable (December 20, 2026).
- All three new sports follow the soccer approach: the sport is picked on the setup page, the game pack carries it, and loading a pack switches the bug, the dock and the Stream Deck keys. When a pack of another sport loads, the plugin switches the Stream Deck to that sport's profile on its own, never at startup. Keys use the pending player name typed in the dock.
- Two designs, B and C, as the prototype shows them; same platform rules as basketball (Mac primary, OBS 31+, Stream Deck 7.1+, offline at game time, SDKVersion 2, no new runtime dependencies).
- **Build order (December 20, 2026, replaces the earlier one-after-another order):** volleyball, baseball and football are built at the same time, each on its own branch, after one shared groundwork step. The branches merge in the order volleyball, baseball, football, and ship as one release, plugin 1.2.
- **No two-color lines (December 20, 2026).** Team elements use one solid team color. The accent color never appears as a line, stripe, edge or underline beside the team's main color. There is no short-name underline anywhere, and timeout pips are white for every team: solid white for a timeout left, dim white for one used. See "What the bug shows".

## Groundwork shared by the new sports

Soccer made the state a union over a shared core. Volleyball, baseball and football each add a member. Before any of the three is built, one shared step (`docs/superpowers/plans/2026-12-21-sports-groundwork.md`) opens the seams, so a new sport is additive and never edits another sport's code paths. Every shared table is filled in for all three sports in that step, and each entry points at files only that sport's branch edits, so the three can be built side by side. None of it changes basketball or soccer behavior.

- **Reducers:** each sport's handler map becomes partial, and a missing handler returns the same state with no events. Adding an action type then needs no "unchanged" entry in every other sport. `reduce` dispatches through a table keyed by sport.
- **Pending player names:** soccer's `withPending` and `takeName` move to `src/shared/pending.ts`, generic over any state with `pending: Record<Team, string>`. Volleyball, baseball and football reuse them.
- **Countdown text:** soccer's `M:SS` formatter, parser and shown-clock helper move to `src/shared/countdown.ts` (soccer re-exports them under their old names). Volleyball's timers and football's game clock use them.
- **Game packs:** every new sport's pack is version 2 with `sport` naming it (my call, following soccer). The parser dispatches on `sport` through a table and falls back to basketball, so every existing message stays word for word. Rule ranges are checked by one shared helper.
- **Saved state:** the shape check and any per-sport restore step come from a table keyed by sport.
- **A generic strip event:** `{ type: 'strip'; text; team; glyphs }`. The reducer writes the strip text with pure text functions (my call), so unit tests pin every string the viewer sees. Soccer keeps its own events.
- **Keys:** each sport declares faces for the key kinds it uses. A key with no face in the current sport draws soccer's inert face, naming the first sport that has one (basketball, soccer, volleyball, baseball, football), so no list of kinds per sport is kept. For the three new sports, `pressKey` runs the reducer on the current state first and shows the alert when the press would change nothing (my call), instead of a list of refusal rules per key.
- **Team timeouts:** `teamTimeout` and `teamTimeoutBack` are shared actions, used by volleyball and football.
- **No game clock:** every state keeps the core clock, and a sport without one leaves it at zero and shows no clock card in the dock (baseball).
- **Pages:** the bug, the dock panels and the setup page's rules block each come from a table keyed by sport. The parts every bug shares (names, team colors, logos, entrance, exit, idle shine, notes, callout) live in one base class. The setup page's Sport dropdown has one entry per sport, and a sport with modes (football, baseball) adds a Mode dropdown (user decision, December 20, 2026). Soccer's note bar and strip code and its word callout become shared modules (`src/web/bug/strip-notes.ts`, `src/web/bug/word-callout.ts`) with soccer's timings as parameters.

## Approaches considered

1. **A rally log per set (chosen, as the prototype).** Each set keeps the list of rally winners. The score, the server (the last rally's winner), set point and the set result all follow from the log, and "take back this team's last point" removes that team's latest entry. It is what the prototype does and it cannot drift out of step.
2. **Stored scores plus a stored server.** Smaller state, but undo has to guess who served before, and a mis-press can leave the serve indicator wrong for the rest of the set.
3. **Points as basketball-style score presses.** No serve, set or match logic; the operator would track sets by hand. This throws away the prototype's set point, match point and serve behavior.

For the timers, the hub's existing core clock carries whichever countdown is live (a timeout during play, or the break between sets) (my call). Only one can run at a time, and the Stream Deck's clock key and the hub's tick already follow the core clock.

## Design

### Game state

`VolleyballState` joins the union with `sport: 'volleyball'` and the shared core (design, teams, clock, visible, note). It adds:

- `rules: VolleyballRules` = `{ bestOf: 3 | 5; setPts; decPts; winBy: 1 | 2; cap; toPerSet; toSec; breakMin; subsPerSet }`. NFHS defaults `{ bestOf: 5, setPts: 25, decPts: 15, winBy: 2, cap: 0, toPerSet: 2, toSec: 60, breakMin: 3, subsPerSet: 18 }`. Ranges (my call): points per set 5-50, deciding set 5-50, cap 0-20 (0 means none), timeouts 0-5, timeout length 15-120 seconds, minutes between sets 1-10, substitutions 0-30.
- `sets: VbSet[]`, each `{ first: Team; serve: Team | null; log: Team[]; to: Record<Team, number>; subs: Record<Team, number> }`. `first` serves the set's first rally; `serve` is a manual correction that lasts until the next rally; `to` and `subs` count timeouts and substitutions used in that set.
- `cur`: the index of the current set.
- `timeout: Team | null`: the team whose timeout is running.
- `hist: 'auto' | 'on' | 'off'`: whether completed set scores show (auto shows them between sets and at the end).
- `pending: Record<Team, string>`: the player name typed in the dock, used by the next call or card for that team, then cleared.

The match phase is derived, not stored (my call): `play` while the current set has no winner, `break` once it does and the match goes on, `final` once a team has won the match. The prototype stored it but always set it from the same rule.

Saved state keeps `version: 1`. On restore the clock comes back paused as for every sport, and a running timeout is dropped (my call): a paused timeout countdown would sit on air until the next rally.

### Rules the hub applies

- A set is won by the first team to reach the target (25, or 15 in the deciding set) with a lead of at least `winBy`. With a cap, reaching target plus cap with any lead also wins. The deciding set is the last possible one (set 5 of 5, set 3 of 3).
- The match is won by the first team to win `ceil(bestOf / 2)` sets.
- **Server:** a manual correction if set, else the last rally's winner, else the set's first server. A rally won by the receiving team is a side out.
- **Set point and match point:** a team has set point when one more point would win it the set, and match point when that set would also win the match. Only during play.
- **Next set:** only between sets. The first server alternates from the previous set's first server. Before the deciding set the dock reminds the operator to set the server from the coin toss.
- **Going back a set** (the dock's set dropdown, for corrections) keeps every set's log; a set that was never played starts empty.
- **Changing the format mid-match** drops sets past the new limit and re-derives the phase, as the prototype does. "Use NFHS rules" resets every number but keeps the match format (my call), so a JV match stays best of 3.

### Actions

Shared actions in volleyball:

- `score { team, delta }`: +1 is a rally point, -1 takes back that team's latest point in the current set. Other amounts do nothing.
- `period { step }`: +1 starts the next set (only between sets); -1 goes back to the previous set.
- `clockToggle`: between sets, starts or pauses the break countdown; during a timeout, ends it (my call: the Stream Deck clock key then doubles as "end timeout"); otherwise nothing.
- `clockSet` and `clockNudge`: the break countdown only, so the operator can run a 5:00 intermission (my call).
- `teamTimeout { team }` and `teamTimeoutBack { team }`: new shared actions for single-kind timeouts, also used by football.
- `visible`, `replay`, `design`, `note`, `hideNote`, `nfhs`, `resetGame`, `tick`, `loadPack`, `dismissPack`, `player`.

Volleyball actions: `point { team }`, `unpoint { team }`, `vbCall { team, call: 'ace' | 'kill' | 'block', player }`, `vbCard { team, kind: 'yellow' | 'red' | 'dq' | 'delayW' | 'delayP', player, coach }`, `endTimeout`, `sub { team, step: 1 | -1 }`, `serve { team }`, `setSet { index }`, `hist { mode }`, `vbSetting { key, value }`.

- A point clears a running timeout and, when it wins a set, starts the break countdown.
- A call scores the point for its team and names it in the strip ("ACE · 8 J. SMITH").
- A red card, a disqualification or a delay penalty gives the opponent the point and the serve; a yellow or a delay warning only shows the strip. Coach marks the card as the bench's. Points from cards only count during play.
- Points, calls and timeouts during a break or after the match do nothing.
- Substitutions count per set, capped at the rule; the strip speaks from three short of the limit (the 15th of 18) on.

### Game pack

```json
{ "version": 2, "sport": "volleyball", "design": "c", "title": "Branham vs Willow Glen",
  "rules": { "bestOf": 5, "setPts": 25, "decPts": 15, "winBy": 2, "cap": 0, "toPerSet": 2, "toSec": 60, "breakMin": 3, "subsPerSet": 18 },
  "teams": { "home": { }, "away": { } } }
```

Missing rules take the NFHS defaults. Errors read like soccer's: `version must be 2`, `rules.setPts must be 5-50`, `rules.bestOf must be 3 or 5`, `rules.winBy must be 1 or 2`. A plugin older than the one that ships volleyball reads the pack as basketball and shows `version must be 1` and `sport must be basketball`, changing nothing. The setup page's hint names the plugin version volleyball needs.

### Timers

- No game clock. The clock cell shows the set: "SET 3", with "DECIDING" above it in the deciding set.
- **Timeout:** 60 seconds by rule, counting down in the clock cell ("TIMEOUT" above it in B; C already shows a TIMEOUT cell above the center block). It ends at 0:00, on End timeout, or on the next point.
- **Between sets:** the break countdown (3:00 by rule) starts on its own when a set ends; the cell shows "SET 4 IN" over the time, then "NEXT / SET 4" at 0:00. The operator can pause, restart or set it.
- Text uses the shared `M:SS` format (60 seconds shows "1:00", a part second rounds up).

### What the bug shows

Ported from the prototype with its timings:

- **B:** away row on top, Branham below, each with logo, short name, timeout pips, a completed-sets column per set (shown with set history), the serve ball, a sets-won cell and the set score; the clock cell at the end with the set cells above the label. SET POINT or MATCH POINT tags slide out to the right of the row that has it.
- **C:** angled plates with logo, name, serve ball, sets-won box and score; the center block with set cells; a SET POINT or MATCH POINT tab above the plate; the TIMEOUT cell above the center block, tinted for the team; the set-history strip ("SET 1 21-25 · SET 2 25-19") above the center block; the note bar.
- **Set cells:** one per possible set; the current set outlined, won sets filled in the winner's main color (one solid color, no accent band), sets no longer needed faded after the match.
- **Two-color rule:** no accent stripe under the C plates; no short-name underline; timeout pips white for both teams (solid white left, dim white used); won-set cells one solid winner color with no accent band; no accent edge on the callout, the B strip, the note bar or the C TIMEOUT cell. Text in the callout may still use the accent color; it is text, not a line.

### Events the bug animates

- **Rally point:** the score ticks up over 300 ms with a 1.22 punch (420 ms); on a side out the serve ball pops in at the new server (340 ms).
- **Set or match won:** the callout in the winner's colors covers the bug for 3000 ms (360 ms wipes): logo ring, "SET 3" or "MATCH" letter by letter (70 ms apart), then "BRANHAM WINS 25-21" or "BRANHAM WINS 3-1". At 2640 ms the sets-won cell punches (1.5, 700 ms), the row flashes, and the strip reads "BRANHAM WINS SET 3 · 25-21" or "FINAL · BRANHAM WINS 3-1". If a call or card caused the point, its strip follows.
- **Call or card without a set ending:** the strip, with drawn card glyphs for cards ("RED CARD · WILLOW GLEN COACH · POINT BRANHAM").
- **Timeout:** the used pip flashes; C raises the TIMEOUT cell for the timeout's length; the strip reads "WILLOW GLEN · 1 TIMEOUT LEFT" (C) or "TIMEOUT · WILLOW GLEN · 1 LEFT" (B), as the prototype.
- **Substitutions:** "WILLOW GLEN · SUB 15 OF 18".
- **Next set:** "SET 3 · BRANHAM SERVES" or "DECIDING SET · TO 15 · BRANHAM SERVES".
- **Set history:** B's columns widen (34 px each) and C's strip rises when shown.
- Entrance, exit, pop-in (logos, pips, set cells, serve ball, score and sets-won count-up), idle shine every 25 s, note bar 810 ms in and 5 s hold: as the prototype.

### Stream Deck keys

| Action | Sports | Settings | Key shows (volleyball) | Press (volleyball) |
|---|---|---|---|---|
| Score | all | team, amount | short name, set score, "+1"/"-1" | point or take back; other amounts inert ("USE +1/-1") |
| Timeout | basketball, volleyball, football | team (kind ignored here) | short name, timeouts left this set | `teamTimeout` |
| Game Clock | all | none | "SET 3"; a timeout or break countdown | break start/pause; ends a timeout |
| Next Period | all | none | "NEXT SET" between sets, the set number during play | next set |
| Show/Hide Bug, Note | all | as today | as today | as today |
| Call (new) | volleyball | team; ace, kill or block | short name, the call | point plus strip |
| Volleyball Card (new) | volleyball | team; yellow, red, disqualify, delay warning, delay penalty | short name, the card in its color | card |
| Sub (new) | volleyball | team; +1 or -1 | short name, "15/18" | counts a substitution |
| Serve (new) | volleyball | team | short name, lit when serving | sets the server |

Volleyball cards get their own action (my call): their kinds differ from soccer's, and one property inspector listing both sports' cards would be harder to set up. A press that changes nothing (a point between sets, Next Set during play) shows the alert.

**Volleyball folder of the "Branham Scorebug" profile (the current key order is in `scripts/deck-profile.mjs`).** Away keys on the left, Branham on the right.

Page 1:

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Row 1 | Away Point +1 | Away Ace | Game Clock | Home Ace | Home Point +1 |
| Row 2 | Away Point -1 | Away Kill | Next Set | Home Kill | Home Point -1 |
| Row 3 | Away Timeout | Away Block | Show/Hide Bug | Home Block | Home Timeout |

Page 2:

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Row 1 | Away Yellow | Away Red | Note | Home Red | Home Yellow |
| Row 2 | Away Sub +1 | Away Serve | | Home Serve | Home Sub +1 |
| Row 3 | Away Sub -1 | | Page 1 | | Home Sub -1 |

Disqualification and the delay cards stay in the dock (my call: they are rare and each gives a point away). The plugin switches to this profile when a volleyball pack loads over another sport.

### Control panel

The dock rebuilds for volleyball. Top to bottom, from the prototype:

1. Top (Show/Hide, Replay entrance, Design B/C) and the pack banner (with the sport-switch line).
2. **Set and serve:** "SET 3" with "of 5, to 25 · in play"; Set dropdown and Next set ("Start set 4" between sets); Serving (away or Branham, a correction); Timer face with Start/Pause break, End timeout, and Set break (accepts "5:00"); Set scores Auto/On/Off; the serve hint, which turns into the coin-toss reminder before the deciding set.
3. **Team cards, away then Branham:** points with Point +1 and -1 and "2 sets, set point"; Ace +1, Kill +1, Block +1; Player box (22 characters, held in the hub as the pending name) and Coach; Timeout, Give back, "1 of 2 left"; Sub +1, -1, "15 of 18 used"; Yellow, Red, Disqualify; Delay Warning, Penalty. Point and call buttons are disabled outside play.
4. Note bar; Game rules (match format, points per set, deciding set points, win by, cap, timeouts per set, timeout length, minutes between sets, substitutions per set, Use NFHS rules); the shared Reset game button, with the text "Reset all sets, scores, timeouts and substitutions? Game rules are kept.".

It fits the same 320 to 400 px dock.

### Setup page

- The Sport dropdown gains **Volleyball** (no Mode dropdown), with the hint "Volleyball needs Branham Scorebug plugin 1.2 or newer.".
- **Level sets the format:** the existing Level field drives it for volleyball (my call: no second control). Varsity sets best of 5; JV, Frosh-Soph and Freshman set best of 3; None leaves it. The Match format field stays editable, with the hint "Varsity is best of 5, JV best of 3. The deciding set goes to 15."
- **Rules block:** the fields above plus "Use NFHS defaults" (keeps the match format). The page keeps each sport's rules while the operator switches sports.
- **Preview:** the volleyball bug over the game still `mockups/backgrounds/volleyball.webp`, or over a drawn gym where the still is missing (the stills are kept out of git, so the published page draws the gym), with the prototype's sample: set 3, Branham 19-17 and serving, sets 1-1 (Willow Glen 25-21, Branham 25-19), one Branham timeout used. Buttons: Play entrance, Point opponent, Point Branham, Win set Branham, Timeout opponent, Show note, Reset. The buttons run the real reducer on the sample and play its events (my call), so the preview shows exactly what goes on air. Key previews: Opponent point, Branham point, Branham timeout.
- Download writes the version 2 volleyball pack.

### Guide and checklist

- Guide: the key list adds Call, Volleyball Card, Sub and Serve; the profile step names the Volleyball folder; a "Running a volleyball match" section covers one press per rally, calls and the Player box, cards that give a point, timeouts and End timeout, the break countdown and Next set, the coin toss before the deciding set, taking back a point, and Varsity/JV format.
- Checklist: "For volleyball, Level matches the match (Varsity best of 5, JV best of 3)" and "The first server is set before the first rally."

## Non-goals

- Rotation tracking, lineups, libero tracking or a player picker.
- Statistics beyond what a call names in the strip.
- Automatic substitution or libero-replacement counting.
- A point cap by default (the setting exists, off).
- The 5-second serve clock.
- Any change to basketball or soccer behavior.

## Testing

- Unit tests: set and match math, server, set and match point, the reducer, pack parsing, keys, strip text, the setup model.
- In the browser: both designs against the prototype by measurement, the dock at 320 px, the setup page switch and preview, the package build.
- On the hardware (a later joint session): the volleyball profile, the profile switch on pack load, a scripted set and timeout from the Stream Deck only, a restart mid-set and mid-break.

## Left to the builder

- Whether volleyball CSS lives in its own file (as soccer's does) and the class names where basketball's rules would otherwise match.
- Key icons and the drawn glyph art.
- How the setup preview's "Win set Branham" button reaches set point quickly (for example a sample set at 24-17).
