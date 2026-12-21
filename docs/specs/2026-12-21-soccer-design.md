# Branham scorebug: soccer design

Date: December 20, 2026
Status: draft for the user's review
Extends: `docs/specs/2026-12-20-scorebug-build-design.md` (the basketball design). Everything this document does not cover follows that design.
Visual source of truth: `mockups/soccer-prototype.html` (approved by the user, designs B and C).

Calls I made that the user has not ruled on are marked "(my call)".

## Intent

Branham also streams soccer. The operator should run a soccer game the same way they run a basketball game: make a game pack on the setup page, unzip it into Documents, load it from the OBS dock, and drive the bug from the Stream Deck. The only new choice before a game is the sport. Loading a soccer pack switches the bug, the control panel and the Stream Deck keys to soccer; loading a basketball pack switches them back. Basketball keeps working exactly as it does today.

The soccer bug follows the approved prototype: NFHS rules, a 40:00 countdown clock per half that holds at 0:00, no stoppage time, goals with an optional player name, cards, a "playing with N" follow-up, overtime, and a penalty-kick shootout in playoff games.

## Decided by the user

- The operator picks the sport on the game setup page. The game pack carries it, and loading a pack switches the bug, control panel and keys to that sport.
- Each sport keeps two designs, B and C, chosen per game.
- Design and motion follow the approved soccer prototype exactly.
- Opponent presets and Branham's defaults apply to both sports.
- Soccer has no team timeouts and no fouls or bonus; those keys and controls do not appear for soccer.
- Same platform constraints as basketball: Mac primary, Windows works, OBS 31 or newer, Stream Deck 7.1 or newer, offline at game time, SDKVersion 2, no new runtime dependencies.
- NFHS rules: two 40:00 halves counting down and holding at 0:00, no stoppage time, a halftime countdown, game type Regular season or Playoff.
- **Game type (December 20, 2026):** the only difference in the regular season is that there are no penalty kicks. Overtime is available in both game types. In the regular season the PK period, PK controls, PK keys and PK slots are unavailable, and a game still tied after overtime ends as "FINAL · TIE". In playoffs a tie after overtime goes to PKs.
- **Moving between periods (December 20, 2026):** on the Stream Deck, soccer periods, including overtime and PKs, advance only with the Next period key; there are no "go to OT" or "go to PKs" keys. The control panel keeps both Next period and the period dropdown, for corrections. Next period follows the game type and skips straight to FINAL once a team leads at the end of a period.
- **Player names on keys (December 20, 2026):** the Stream Deck Goal and Card keys use the player name typed in the OBS dock's Player box for that team, the same pending name the dock's own buttons use, and then clear it. The pending name lives in the hub so the keys can read it.
- **Profile switching (December 20, 2026):** when a pack of the other sport is loaded, the plugin switches the Stream Deck to that sport's profile on its own. It never switches at startup.
- **Out-of-turn penalty kicks (December 20, 2026):** during PKs, a kick for the team that is not up next is accepted and recorded, never blocked. The bug keeps highlighting the team that is up next, and Undo fixes a mistake.
- **No two-color lines (December 20, 2026):** no two-color line appears anywhere near a team, in either sport and in the shipped basketball bug. Every team element uses one solid team color; the team's accent color never appears as a line, stripe, edge or underline beside the team's main color. This removes C's accent stripe under the plate, B's two-tone underline under the short name, the two-tone timeout and foul pips, the accent edge inside the event callout and the accent top border of the note bar, on the bug, the setup page preview and the key images. Layouts keep their sizes: a removed line becomes nothing or the same solid team color, never a shift. This supersedes the prototypes and the basketball design wherever they draw such a line. B's short-name underline is removed entirely, and every timeout and foul pip is white for every team: solid white when remaining, dim white (`rgba(255,255,255,.25)`) when used.
- **Clock corrections on keys (December 20, 2026):** the soccer profile has a clock start/stop key on page 1 and +1s, -1s, +1m and -1m keys on page 2. NFHS has no added time, and the referee may have the timer correct the clock (NFHS soccer rule 5-3-2i).

## Approaches considered

### How sport is modeled

1. **One state type per sport over a shared core (chosen).** `GameState` becomes a union of `BasketballState` and `SoccerState`, told apart by `sport`. Both carry the same core (design, teams, clock, visibility, note); each adds its own scores and rules. Basketball code keeps its exact types, so the compiler stops any soccer field from leaking into basketball and the reverse.
2. **One flat state with optional soccer fields.** Fewer types, but every basketball function would see soccer fields it must ignore, and a missed check could change basketball behavior without a type error.
3. **A separate soccer plugin or hub.** No risk to basketball, but two installs, two ports, two OBS sources and two sets of keys. It breaks the one-file install and the "same OBS setup every game" promise.

Approach 1 is the only one that keeps one install and lets the type checker guard basketball.

### How keys follow the sport

1. **Sport-aware shared keys, soccer-only keys, and one profile per sport that the plugin switches to (chosen).** Score, Game Clock, Next Period, Show/Hide Bug and Note work in both sports. Card, Penalty Kick and Final Whistle are soccer-only; Foul, Timeout and Double Foul are basketball-only. A key whose sport is not loaded draws a dimmed face naming its sport and does nothing when pressed, apart from the Stream Deck's alert. The plugin ships a basketball profile and a soccer profile for the MK.2 and switches the deck to the matching one when a pack of the other sport is loaded.
2. **A full second set of soccer actions** (soccer score, soccer clock and so on). Clear in the action list, but it duplicates five actions and the hub logic behind them.
3. **One generic "team event" key** configured for any purpose. Fewest actions, but the key faces can't show anything specific and setting it up is harder for the operator.

## Design

### Game state

- **Shared core** (both sports): `version: 1`, `sport`, `design`, `teams`, `clock` (`remainingMs`, `runningSince`, run by the hub as today), `visible`, `note`.
- **Basketball state:** unchanged. The current `GameState` interface is renamed `BasketballState`, with `sport: 'basketball'`.
- **Soccer state:** the core plus:
  - `rules: SoccerRules` = `{ gameType: 'regular' | 'playoff'; halfMin; htMin; otMin; otPeriods }`. NFHS defaults: `{ gameType: 'regular', halfMin: 40, htMin: 10, otMin: 10, otPeriods: 2 }`. Ranges: half 1-45 minutes, halftime 1-20, overtime period 1-15, overtime periods 0-4 (my call; the prototype allowed any number from 1).
  - `period`: the id of the current period (next section).
  - `scores[team]` = `{ score, yellows, reds, pk }`, where `reds` counts players sent off (a straight red or a second yellow) and `pk` is the team's kicks in order, each `'make'` or `'miss'`.
  - `pkFirst`: the team that took the first kick, or `null`.
  - `pending[team]`: the player name typed in the dock's Player box for that team and not yet used (empty when none). The next goal or card for that team, from the dock or a Stream Deck key, uses it and clears it.
- **Saved state:** `state.json` keeps `version: 1` and gains the soccer shape. Restore works as today for both sports: the clock comes back paused at what it showed, a showing note comes back hidden. The shape check that guards a damaged file checks each sport's own parts (for soccer, that `pk` is an array).

### Actions and the reducer

- `reduce(state, action, now)` stays the single entry point. It hands the state to the basketball reducer or the soccer reducer by `state.sport`.
- **Shared actions** work in both sports, with each sport's own rules where they differ: `clockToggle`, `clockSet`, `clockNudge`, `period` (step +1 or -1), `visible`, `replay`, `design`, `note`, `hideNote`, `nfhs`, `resetGame`, `tick`, `loadPack`, `dismissPack`, and `score` (in soccer, +1 is a goal with no player name and -1 takes a goal away; other amounts do nothing).
- **Soccer actions:** `goal { team, player }`, `card { team, kind: 'yellow' | 'second' | 'red', player, coach }`, `uncard { team, kind: 'yellow' | 'red' }`, `pk { team, result: 'make' | 'miss' }`, `pkUndo { team }`, `setPeriod { id }`, `final`, `soccerSetting { key, value }`, `player { team, player }` (sets the team's pending name as typed, capped at 22 characters).
- **Player names:** a `goal` or `card` uses its own `player` when not empty, otherwise the team's pending name; either way it clears that team's pending name. The dock's buttons send the Player box's text; the keys send an empty name, so they pick up whatever is pending. `resetGame` clears both pending names.
- An action from the other sport returns the state unchanged with no events, so the hub does not broadcast or save. `parseAction` validates every action as today; player names are trimmed and capped at 22 characters (the prototype's limit). A pending name is stored as typed, so the dock can type spaces, and trimmed when a goal or card uses it.
- The basketball reducer and its tests do not change. The handlers both sports share (visibility, design, note, note expiry) move into a shared module typed over the core, with the same behavior.

### Game pack

- **Basketball packs stay `version: 1`**, byte for byte as the setup page writes them today, so an operator who has not yet updated the plugin can keep running basketball (my call).
- **Soccer packs are `version: 2` with `sport: 'soccer'`** and soccer rules:
  ```json
  { "version": 2, "sport": "soccer", "design": "c", "title": "Branham vs Willow Glen",
    "rules": { "gameType": "playoff", "halfMin": 40, "htMin": 10, "otMin": 10, "otPeriods": 2 },
    "teams": { "home": { }, "away": { } } }
  ```
  Teams and logos are checked exactly as for basketball.
- **Parsing:** a pack whose `sport` is `soccer` is checked as a soccer pack and must be version 2. Anything else is checked as a basketball pack, exactly as today (version 1, `sport` must be `basketball`), except that a missing `sport` is read as basketball, so a hand-made or very early pack without the field still loads. Every existing error message stays word for word.
- **On an older plugin**, a soccer pack shows "version must be 1" in the panel and changes nothing. The setup page says, next to the sport picker, that soccer needs plugin version 1.1 or newer.
- **Loading:** `packToGame` builds a fresh basketball or soccer game from the pack. The pack banner reads as today; when the pack's sport differs from the loaded game's, it adds "This switches the scorebug to soccer." (or basketball). The confirm text names what resets for that sport.

### Periods and game type

The period list comes from the rules:

| Id | Label | Kind | Clock |
|---|---|---|---|
| `1H` | 1ST HALF | play | counts down from `halfMin` |
| `HT` | HALFTIME | break, timed | counts down from `htMin` |
| `2H` | 2ND HALF | play | counts down from `halfMin` |
| `ER` | END OF REG | break | none; the clock cell shows the label |
| `OT1` | OT 1 | play | counts down from `otMin` |
| `OTB2` | OT BREAK | break | none |
| `OT2` | OT 2 | play | counts down from `otMin` |
| `PK` | PKs | shootout, playoff only | none |
| `FT` | FINAL | final | none |

`ER` and the overtime periods appear in both game types; `PK` appears only in playoffs. With `otPeriods` 0, `ER` leads straight to `PK` (playoff) or `FT` (regular).

**Next period** (`period +1`):

- From `1H` to `HT` to `2H` always.
- From `2H` or any later period except `PK`: if one team leads, go straight to `FT`. Otherwise go to the next period in the list.
- From `PK`, go to `FT`. From `FT`, nothing happens.

So a regular-season game tied after the 2nd half goes `2H` → `END OF REG` → `OT 1` → `OT BREAK` → `OT 2` → `FINAL · TIE`, and a playoff game tied through overtime goes on to `PKs` → `FINAL`.

**Ending a tied regular-season game without overtime (my call):** one obvious path. Next period always moves along the list, so a tie after the 2nd half lands on END OF REG; a second Next period press starts OT 1. To end the game there instead, the operator presses **Final Whistle**, a key on page 2 of the soccer profile and a "Final" button next to Next period in the panel. Final Whistle goes to `FT` from any period. It also covers a game the referees end early.

**Entering a period** stops the clock and sets it to that period's full length (timed periods) or 0 (others). Entering `FT` sends a `final` event. `period -1` goes to the previous period in the list. The panel's period dropdown (`setPeriod`) can jump anywhere in the current list, for corrections.

**Changing rules mid-game:** a rule change that would remove the current period from the list (for example switching to Regular season during PKs, or lowering overtime periods during OT 2) is refused and the panel says why. Changing the half length during a half shortens the clock if it is above the new length, as the prototype does. "Use NFHS rules" resets the minutes and overtime periods but keeps the game type (my call), so it never drops a playoff game's PKs.

### The clock

- Counts down in every timed period (halves, halftime, overtime). It runs in the hub as today.
- **Holds at 0:00.** When the running clock reaches 0 it stops at 0. There is no stoppage time and no automatic move to the next period; the operator presses Next period. Unlike basketball, reaching 0:00 sends no event and shows no strip (the prototype shows nothing).
- **Display:** `M:SS` at all times, rounding a part second up, so 0:00 means time is up (40:00, 23:41, 0:05). No tenths. Break periods show their label in the clock cell instead, in the smaller "break" type. During PKs, design C's clock cell shows "PKs" over the shootout tally, away first ("3-4"); design B shows "PKs" alone, because B carries each team's total in its own cell.
- **Start, set and nudge** work only in timed periods and keep the clock between 0:00 and the period's full length. Panel nudges are -1m, -1s, +1s and +1m.
- **Elapsed minute for the strips:** in a play period, minute = minutes played before this period + min(floor((length - remaining) / 60000) + 1, length in minutes). So 23:41 left in the 1st half is 17', 0:00 left is 40' (never 41'), the 2nd half adds 40, and OT k adds both halves plus the earlier overtime periods. Outside play periods there is no minute and the strip leaves it off. The reducer computes the minute when the goal or card happens and puts it in the event, so a late redraw can't shift it.

### Cards and players on the field

- **Per team:** `yellows` (yellow cards shown to players) and `reds` (players sent off). The bug draws one red marker per player sent off; yellows show only in the panel.
- **Kinds:** Yellow adds a yellow. Red and 2nd yellow add a player sent off; a 2nd yellow does not add another yellow (the player's first one is already counted).
- **Coach cards are not counted:** a card with Coach ticked changes no count and adds no marker; only the strip names the bench ("YELLOW CARD · WILLOW GLEN COACH · 17'"). The prototype counted a coach's yellow in the panel's yellow tally; this design follows the user's brief instead.
- **Playing with N:** `11 - reds`, where 11 is a constant (my call: high school soccer is always 11 a side, so it is not a setting). Reds are capped at 11.
- **Remove yellow and Remove red** take one away, never below 0, with no animation.
- The system does not track which player holds a yellow; the operator chooses 2nd yellow.

### Penalty-kick shootout

- **Kick list:** each team's kicks in order. `pkFirst` is the team that kicked first, set by the first kick and cleared when both lists are empty again.
- **Order:** the team with fewer kicks is up; on equal kicks, `pkFirst` is up. A kick by the team that is not up is accepted and recorded (the user's decision); the up-next highlight then follows the counts again, and Undo fixes a real mistake.
- **Kicks only count in the PK period.** A kick outside PKs is refused, so a stray press can never decide a tie on the FINAL note.
- **Slots:** five per team, then one more for both teams each time either team kicks past five (sudden victory). The next kicker's empty slot has a brighter outline.
- **Totals:** the kicks each team made, shown beside its score on the bug while the shootout is on.
- **Winner:** while either team has fewer than five kicks, a team has won once its made kicks exceed what the other team can still reach in its five. Once both have five or more, a team has won when kick counts are equal and made kicks differ. After a winner, further kicks are refused until a kick is undone.
- **The shootout does not end the game on its own** (my call, as in the prototype). The panel shows "Willow Glen wins the shootout 4-3. Press Final or Next period." and the operator moves to FINAL.
- **Undo:** each team has its own Undo, which removes that team's last kick, as in the prototype. Order and next kicker follow from the counts, so undoing either team's last kick leaves a consistent state.

### FINAL note

On entering FINAL the bug shows the result in the note bar (C) or strip (B) for the usual note time, swept in the winner's color, neutral for a tie:

- one team ahead: "FINAL · BRANHAM WINS"
- level score, shootout decided: "FINAL · WILLOW GLEN WINS 4-3 ON PKs"
- level score otherwise: "FINAL · TIE"

The clock cell already says FINAL, so the note says who won.

### What the bug animates

All timings are the prototype's.

- **Entrance and exit:** as basketball for each design. The pop-in also pops the red markers and PK slots.
- **Goal:** a callout in the scoring team's colors covers the bug for 3000 ms (wipe on and off in 360 ms each): the logo ring pops, GOAL drops in letter by letter, the team name slides in, one shine. As the wipe-off starts (2640 ms), the score counts up and flashes, and the strip shows "GOAL · 8 J. SMITH · 17'" (the team name when no player is given). A goal while the bug is hidden updates the score only. A second goal during a callout restarts the callout with the newest score.
- **Cards:** the strip shows the card with a drawn card glyph in front ("YELLOW CARD · 5 A. LEE · 31'"; a 2nd yellow shows a red card with yellow behind it). When a player is sent off, the new red marker drops in, and after the card message the strip follows once with "WILLOW GLEN PLAYING WITH 10".
- **Playing with N strip:** as above, once per send-off; a removed red does not announce.
- **PKs:** entering PKs opens each team's slot row and total cell (B's rows grow from 56 to 74 px; C's strip under each plate opens). Each kick pops its slot; a make turns green with a check, a miss red with a cross.
- **FINAL:** the note above.
- **Note bar and strip:** as basketball (810 ms in, 5 s hold). B's strip is white for a plain note and takes the team's colors for anything about a team. Card messages carry the glyph in both designs.
- **Idle shine** every 25 seconds while visible, as basketball.
- **No soccer timeout, foul, bonus or banner elements.** Design B shows short names with no underline (the user's no-two-color-lines decision replaces the prototype's two-tone underline); design C uses slimmer plates (450 × 62 px) than basketball, per the prototype.

### Stream Deck actions

| Action | Sports | Settings | Key shows | Press |
|---|---|---|---|---|
| Score | both | team, amount | team short name, score; "+1"/"-1" | basketball as today; soccer +1 is a goal, -1 takes one away, other amounts inert |
| Game Clock | both | none | the clock, running (green) or stopped (red); a break shows its label | start or stop (soccer: timed periods only) |
| Clock Adjust (new) | both | +1s, -1s, +1m, -1m | the clock and the amount | nudges the clock |
| Next Period | both | none | the period label, "NEXT" | next period by the rules above |
| Show/Hide Bug | both | none | LIVE or HIDDEN | as today |
| Note | both | text, color | the note text | as today |
| Card (new) | soccer | team; yellow, 2nd yellow or red | team short name and its count (yellows, or players sent off), framed in the card color | shows the card; never a coach card |
| Penalty Kick (new) | soccer, playoffs | team; make, miss or undo | team short name, "made/taken" (for example "3/4"), the result; the frame lights when that team is up | records or undoes a kick; an out-of-turn kick is recorded |
| Final Whistle (new) | soccer | none | "FINAL" | goes to FINAL |
| Foul, Timeout, Double Foul | basketball | as today | as today | as today |

- **Off-sport keys:** a key for the other sport draws a dimmed face with its sport's name ("BASKETBALL" or "SOCCER") and a dash, and pressing it only shows the alert. In a regular-season soccer game, Penalty Kick keys show "NO PKs". A soccer Score key set to +2 or +3 shows "USE +1/-1".
- **Player names on keys (the user's decision).** Goal and Card keys use the team's pending name, the one typed in the dock's Player box, and the goal or card clears it. With nothing typed, the strip names the team. Coach is never applied from a key.
- **Profiles (switching is the user's decision):** the package ships two MK.2 profiles, "Branham Basketball MK2" and "Branham Soccer MK2". When the loaded game's sport changes while the plugin is running (a pack load), the plugin switches each connected MK.2 to that sport's profile. It never switches at startup, so it does not override the operator's choice on every launch. Other Stream Deck models are set up by hand, as the guide already explains for basketball.

**Soccer MK.2 profile.** Away keys on the left, Branham on the right, matching the bug.

Page 1:

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Row 1 | Away Goal (+1) | Away Yellow | Game Clock | Home Yellow | Home Goal (+1) |
| Row 2 | Away Red | Away 2nd Yellow | Next Period | Home 2nd Yellow | Home Red |
| Row 3 | Away PK Make | Away PK Miss | Show/Hide Bug | Home PK Miss | Home PK Make |

Page 2:

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Row 1 | Away Goal -1 | Clock -1m | Final Whistle | Clock +1m | Home Goal -1 |
| Row 2 | Away PK Undo | Clock -1s | Note | Clock +1s | Home PK Undo |
| Row 3 | | | Page 1 | | |

The PK keys sit on page 1 (my call) so the operator never changes pages during a shootout; corrections and the clock adjustments sit on page 2.

### Control panel

The dock rebuilds its cards when the loaded sport changes. For soccer, top to bottom:

1. **Top:** Show/Hide bug, Replay entrance, Design B/C (as basketball).
2. **Pack banner:** as basketball, plus the sport-switch line.
3. **Clock and period:** clock face; Start/Stop (disabled outside timed periods); -1m, -1s, +1s, +1m; Set clock (accepts "23:41" or "23"); Period dropdown, Next period, Final.
4. **Team cards, away then Branham:** score with Goal +1 and -1; Player box (optional, 22 characters; what is typed is sent to the hub as the team's pending name and used by the next goal or card for that team, from this card or a Stream Deck key, then cleared) and a Coach checkbox (applies to the next card, then clears); Yellow, 2nd yellow and Red buttons with card glyphs; a line such as "1 yellow, 1 sent off, playing with 10"; Remove yellow, Remove red. In playoff games, a PKs row: Make, Miss, Undo and "3 of 4", with Make and Miss enabled for both teams during PKs until the shootout is decided, and the team that is up marked.
5. **Shootout status** (during PKs): who is up, or who has won.
6. **Note bar:** as basketball.
7. **Game rules:** Game type, Minutes per half, Halftime minutes, Minutes per overtime period, Overtime periods, Use NFHS rules.
8. **Reset game:** confirm text "Reset scores, cards, shootout, period and clock? Game rules are kept."

The hint under the team cards follows the prototype. It fits the same 320 to 400 px dock as basketball.

### Setup page

- **Sport picker:** Basketball or Soccer, now enabled, at the top of the Game card. The hint under it says soccer needs plugin 1.1 or newer.
- **Rules:** the rules block swaps with the sport. Soccer shows Game type (Regular season or Playoff; hint "Playoff adds penalty kicks after overtime."), Minutes per half, Halftime minutes, Overtime minutes, Overtime periods, and "Use NFHS defaults". The page keeps both sports' rules while the operator switches back and forth (my call), so a switch never loses an edit.
- **Preview:** switches renderer and design with the sport, over the soccer field background (`mockups/backgrounds/soccer-field.webp`) for soccer. The sample game is 1-0 to Branham with 23:41 left in the 2nd half (my call). Soccer preview buttons: Play entrance, Goal opponent, Goal Branham, Red card opponent, Show note, Reset score. The key previews show Opponent goal, Branham goal and Opponent yellow.
- **Teams, presets, logos, colors, remembered opponents:** unchanged and shared by both sports.
- **Download:** basketball packs are written exactly as today; soccer packs as version 2. The file name pattern is unchanged.

### Guide, checklist and site

- **Setup guide:** the key list adds Card, Penalty Kick, Final Whistle and Clock Adjust; the profile step names both profiles and says the plugin switches between them when a pack of the other sport is loaded; a short "Running a soccer game" section covers goals and player names, cards and Coach, the clock holding at 0:00 and halftime, Next period through overtime, Final Whistle, and PKs in playoff games.
- **Game-day checklist:** add "The sport on the setup page matches the game", "For a playoff game, Game type is Playoff", and "The Stream Deck shows the right sport's keys".
- **Site, README, manifest and package descriptions:** say basketball and soccer. Plugin version 1.1.0.0 (my call).

## Non-goals

- Per-player rosters, lineups or a player picker. The player box is free text.
- Shot, possession, corner or foul statistics.
- Stoppage or added time, or a "+N" cell. NFHS has none.
- Tracking which player holds a yellow card, or automatic second-yellow detection.
- Aggregate scores, standings or records.
- Automatic period changes when the clock reaches 0:00, or an automatic end when the shootout is decided.
- A soccer timeout or injury-stoppage indicator.
- Any change to basketball behavior.

## Testing

- Unit tests for the soccer rules, reducer, pack parsing, keys and text, alongside the unchanged basketball tests.
- In the browser: both sports' bug and panel against the dev hub, the setup page sport switch and preview, and the package build. Layout and timing are checked by measurement against the prototype, as for basketball.
- On the hardware (a later joint session): both profiles on the MK.2, the profile switch on pack load, a scripted soccer half and shootout from the Stream Deck only, and the restart checks mid-half and mid-shootout.

## Left to the builder

- The class names soccer markup uses where basketball's `bug.css` rules would otherwise apply, and whether soccer CSS lives in its own file.
- How much of basketball's note-bar code the soccer note code reuses, as long as basketball's note timings measure the same.
- Key icons for the new actions.
- The device type the MK.2 reports to the SDK for the profile switch.
