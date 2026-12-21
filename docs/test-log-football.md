# Football test log

## Football and flag football, browser

December 21, 2026. Branch `football` at 1183d67, built into `dist` before the run.

Method: headless Chrome with `/bug` at 1920 x 1080 and `/control` at 320 x 900. Dev hubs ran on ports 41680 to 41683 and the setup page and guide were served from `site/` on 8881. Actions were posted to `/action`, or the dock buttons were clicked by script. Measurements come from the page (rectangles, computed styles, text); a screenshot of each key state was also looked at. Nothing here was run in OBS or on a Stream Deck.

### Other sports after football

Football was loaded and played (touchdown, flag, Q4, a 36-point lead, down bar hidden), then a basketball pack and a soccer pack were loaded into the same open bug page, in design C and B.

| Check | Result |
|---|---|
| Bug root classes, inline style, body and html classes after the swap | No `football`, `down-`, `has-ball` class; no possession ball, down bar or running-clock element; no football text. Pass |
| Basketball: +2 for home, then next period | Score 0-2 after the strip; period 1ST QTR to 2ND QTR (B: 1ST to 2ND). Pass |
| Soccer: goal with a player name, then next period | Score 0-1, strip "GOAL · 8 J. SMITH · 1'"; 1ST HALF to HALFTIME. Pass |
| Dock after the swap, both sports | No football text or class; panel headings are the sport's own; `scrollWidth` 320. Pass |
| Dock open at flag football, then a basketball pack loaded under it | Headings change to the basketball set; no football text or class. Pass |

### Football, design C and B

| Check | Result |
|---|---|
| Kickoff, then set spot WG 25 | KICKOFF, then 1ST & 10 WG 25 (B: BALL ON WG 25). Pass |
| Gain 4, gain 7 | 2ND & 6, then a first down at 36, line to gain 46, "1ST DOWN" event. Pass |
| Flag up, penalty enforced against the offense (holding, 10) | Flag clears, ball back to the 26, strip "PENALTY · HOLDING · WILLOW GLEN · 10 YARDS". Pass |
| Penalty declined | Ball unchanged; strip "PENALTY DECLINED · OFFSIDE · BRANHAM". Pass |
| Timeout | Timeouts 3 to 2, one pip used, strip "2 TIMEOUTS LEFT". Pass |
| Touchdown with a named player | +6; callout shows the team name, strip "TOUCHDOWN · 12 J. SMITH"; try ball at BHS 3. Pass |
| PAT good, field goal, safety with free kick | +1; +3; +2 to the scoring team and a free kick from the 20. Pass |
| Interception | Ball flips to the other team at its 30, strip "INTERCEPTION · BRANHAM BALL". Pass |
| Interception, fumble and first down during a try; during halftime | Refused, ball unchanged. Pass |
| Q3 with a 36-point lead, then Q4 | Not latched in Q3; latched on entering Q4, strip "RUNNING CLOCK · 35-POINT RULE". Pass |
| Lead cut to 12 | Latch stays on. Pass |
| Tied Q4, next period | OT1; each team has 1 timeout; ball at the opponent's 10, goal to go. Pass |
| OT touchdown, then 2-point try, good | Try from the 3; the other team starts goal to go at its spot, no kickoff. Pass |
| OT: kickoff, field goal, safety, turnover, turnover on downs | Kickoff refused; after each of the others the next team starts goal to go at the 10, with no kick. Pass |
| Next period from OT with a leader | FINAL, "FINAL · WILLOW GLEN WINS". Pass |
| Final after an overtime | Timeout pips go back to three a side, two shown used, instead of the one overtime timeout. Minor, see the report |

### Flag football, design C and B

| Check | Result |
|---|---|
| Opening series | Starts at the 14, 1ST & 6. Pass |
| Kickoff, field goal | Both refused. Pass |
| 80-yard series: +7, +20, +20, +17 | First downs across the 20, 40 and 60 zone lines (line to gain 40, 60, 80); ends 2ND & GOAL at the 78. Pass |
| Touchdown, 1-point try; switch to 2 points; back to 1 | Tries from the 3 (1-PT TRY) and the 10 (2-PT TRY). Pass |
| Try resolved | The other team starts at its 14 as a snap; no kickoff. Pass |
| Comeback after a failed try while trailing 6-7 | Trailing team keeps the ball, 4TH & 20 at its 20, strip "COMEBACK POSSESSION". Pass |
| Two-minute timeout | Refused in Q1; in Q2 stops the running clock, "2:00 TIMEOUT" and strip. Pass |
| 28-point lead in Q4 | Not latched at 3:20; latched when the clock is set to 1:50, strip "RUNNING CLOCK · 28-POINT RULE". Pass |
| Overtime from a tie | OT1, ball at the 20 (spot 60), goal to go. Pass |
| OT3 | 1-point try refused; 2-point try from the 10; good try adds 2 and the other team starts goal to go. Pass |

### Restart

Hub stopped and started again on the saved data with a Q4 game, a 36-point lead (latched), down bar hidden, flag up, ball on a try, and the clock running.

| Check | Result |
|---|---|
| Clock | Paused at 4:55 (saved 294.2 s); the page showed 4:54 just before, so the saved value is within about a second of the live one. Pass |
| Flag, ball, latch, hidden down bar | All intact, in design C and B. Pass |
| Entrance | `Element.animate` call count unchanged (86 to 86 in C, 84 to 84 in B); bug classes the same. Pass |

The flag stops the clock, but the clock can be started again with the flag up, so both were set together.

### Down bar toggle

Football and flag football, design C and B.

| Check | Result |
|---|---|
| Dock "Down bar" button | Label goes Shown to Hidden; state changes. Pass |
| Posted Down Bar press (`downBar` with no value) | Shows again. Pass |
| C: plates and clock block | Same rectangles hidden and shown (plate at 285.3, 958, 597.5 x 62). Pass |
| B: box | Top-left stays at 64, 52; the box is 178 high shown and 132 hidden. Pass |
| A flag with the bar hidden | The cell opens (`down-off` removed); closes when the flag clears. Pass |

### Names in design C

EVERGREEN VALLEY and MENLO-ATHERTON on the left and the right plate, in each of: at rest with the ball on the other side, with the ball, note up, 48-48 (two-digit scores), flag up, down bar hidden, and note plus ball plus 48-48 together (7 states, 4 combinations).

| Check | Result |
|---|---|
| Font size | 34px in every state. Pass |
| Cut off | `scrollWidth` at most `clientWidth` and text width at most box width in all 28 readings; no ellipsis in use. Pass |
| Widths | EVERGREEN VALLEY 262.8 px, MENLO-ATHERTON 239.8 px; plate 597.5 px. Pass |

### Dock at 320 px

Football and flag football, at rest, with a flag, in a try, and in overtime: `scrollWidth` 320, no element past 320 px. Pass.

### Setup page and guide

| Check | Result |
|---|---|
| Sport switch through Basketball, Soccer, Football, Basketball, in design C and B | Preview, background, rules block and key previews follow each. Pass |
| Mode dropdown | Present for Football only. Pass |
| Football and flag football previews | Both modes load; three key previews. Pass |
| Two-color lines in the previews | Only the neutral plate edge shared with the other sports, the white top of the down box, and white or 25% white timeout pips. Pass |
| Football and flag football background photos | Kept out of git, so a build without them returns 404 and shows the drawn field (dark top, green bottom). As designed |
| Guide football section at 1400 and 390 px | Eleven headings, no sideways scroll, no broken images, text wraps cleanly. Pass |

### After the final review fixes

| Check | Result |
|---|---|
| Set spot after a kickoff, football and flag football | First down at the spot with the right line to gain. Pass |
| Back from the 4th quarter to the 3rd | Timeouts used stay used. Pass |
| Timeout button at halftime | Disabled for both teams. Pass |
| FINAL in designs B and C | Timeout marks and their tabs are gone, nothing else moves. Pass |
