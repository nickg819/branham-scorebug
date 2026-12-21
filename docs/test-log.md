# Test log

## Soccer, browser

December 20, 2026. Branch `soccer` at 9f4eb24, compared with `main` at 968649c, which was built in a separate worktree.

Method: Chrome, with `/bug` at 1920 x 1080 and `/control` at 320 x 900. The dev hubs ran on 41646 (`soccer`) and 41647 (`main`), and the setup pages on 8813 and 8814. Timed runs were made with the bug's tab in front at about 60 frames per second. One run made with the tab behind (one frame per second) was thrown away and repeated. The repeat also dropped to one frame per second for about 5 seconds, outside the timed samples. Actions were posted to `/action` or clicked by script. Nothing here was run in OBS or on a Stream Deck.

### Basketball, compared with main

| Check | Expected | Measured | Result |
|---|---|---|---|
| C layout: base, bonus and used timeouts, note up, period over (54 elements each) | Same position and size as main, apart from the removed accent lines | Same, except the note sweep is 1094 x 50 (was 1094 x 47), covering the old line's band | Pass |
| B layout: base, bonus and used timeouts, period over (51 elements each) | Same position and size as main | Same | Pass |
| Colors, both designs | Only the accent-line removal differs | C plate stripe, event cell edge and note bar top gone; timeout pips white, or 25% white when used; nothing else differs | Pass |
| C note show, logo x at 0, 150, 300, 450 ms | 0, 28, 74, 78 px outward | 0, 28.04, 73.68, 78; main within 0.03 px | Pass |
| C note show, text opacity at 600, 750, 900 ms | Reaches 1 by 900 ms | 0.36, 0.95, 1; main the same | Pass |
| C note hide, logo x at 450, 600, 750, 900 ms | Mirrors the show | 78, 49.78, 4.27, 0; main within 0.02 px | Pass |
| C note, time up before it starts to hide | 5810 ms plus the hub's tick | 5906 ms; main 5856 ms | Pass |
| C +3 callout, 0 to 2450 ms | Same as main | Wipe, scale and plate opacity within 0.05 of main; removed by 2450 ms | Pass |
| Keyframes and timings in both designs: note, hide, +3, +2, foul, timeout, double foul, replay, exit, enter | Same as main | Same, except the used-pip pulse now fades a white fill instead of opacity; the 25-second idle shine fell in different samples | Pass |
| Bug text after each event | Same as main | Same | Pass |
| Panel at 320 px: 72 steps over every control, with a good and a bad value in each field | Same posts, states and error messages as main | Same | Pass |
| Panel layout (178 elements) | Same as main | Same; the team swatch has no accent edge | Pass |
| Panel width | `scrollWidth` 320 or less | 303 | Pass |
| Pack with no away logo | Circle with initials, the size of a logo | 96 x 96 circle in the team color, "LEI" | Pass |
| Pack with a bad color | Banner lists the error | "teams.home.color must be #rrggbb" | Pass |
| Not now on the pack banner | Banner goes away and stays away | No banner 4.5 s later | Pass |
| Hub stopped and restarted with the clock running | Last frame stays, no entrance | Clock held at 7:44, score kept, no entrance | Pass |

### Soccer, regular season (Willow Glen preset; design C, then B)

| Check | Expected | Measured | Result |
|---|---|---|---|
| Clock running, then set to 23:41 | Counts down; shows 23:41 | 39:59 after 1.3 s; 23:41 | Pass |
| Goal with a player name | Callout for 3000 ms, strip as it wipes off, score counts up | Callout gone at 3002 ms (B 3005); "GOAL · 8 J. SMITH · 17'" at 2649 ms (B 2644); 1-0 | Pass |
| Coach yellow | Strip names the coach; not counted | "YELLOW CARD · BRANHAM COACH · 17'"; counts stay 0 | Pass |
| Red card | One marker, card strip, then the players left | One marker; "RED CARD · 5 A. LEE · 17'", then "BRANHAM PLAYING WITH 10" at 5816 ms (B 5813) | Pass |
| Next period to halftime, clock started | 10:00, counts down | 10:00, then 9:59 | Pass |
| 2nd half clock runs out | Holds at 0:00, no strip | 0:00, stopped, no strip | Pass |
| Next period from a 1-1 tie | END OF REG, OT 1, OT BREAK, OT 2, FINAL | Same order; "FINAL · TIE" in neutral colors | Pass |
| No shootout | No PK row, slot or period | None on the bug; no PKs row or PKs period in the panel; a posted kick and a jump to PKs were both refused | Pass |

### Soccer, playoff (design C, then B)

| Check | Expected | Measured | Result |
|---|---|---|---|
| Kick before PKs | Refused | Not recorded | Pass |
| Tie through OT 2 | PKs, five empty slots a side | PKs, five a side, totals 0 and 0; B rows 74 px tall | Pass |
| Each kick | Its slot pops for 320 ms and takes the result | 320 ms on that slot only | Pass |
| Out-of-turn kick (Willow Glen twice in a row) | Recorded; the highlight follows the counts | 3 kicks to 1; the highlight stays on Branham until the counts are level | Pass |
| Undo | Removes that team's last kick; the highlight follows | Back to 2 and 2, Willow Glen up | Pass |
| Hub restarted at 2-2 | Kicks, period and score return, no entrance | All returned; no entrance animation; panel reads "Willow Glen is up. Kick 3." | Pass |
| Kick after the shootout is decided | Refused | Still five kicks each | Pass |
| Final, shootout 4-3 | "FINAL · WILLOW GLEN WINS 4-3 ON PKs" | Same text, up for 5820 ms (B 5824) | Pass |
| Sudden victory | Sixth slot for both teams, then a winner | Six slots a side; "FINAL · BRANHAM WINS 5-4 ON PKs" | Pass |
| Final pressed 500 and 2400 ms after a goal | FINAL note is the last thing shown | Before the fix: the goal strip replaced it at 2645 to 2655 ms. After (53e39ec): the FINAL note stayed up until 6333 and 8231 ms (B 6335 and 8229), and no goal strip appeared | Fail, fixed, pass |
| Red card 1 s after a goal (fixed in 04f2a88) | Card strip, then the players left; no goal strip | Card strip at 1007 ms (B 1014), "BRANHAM PLAYING WITH 10" from 6829 to 12644 ms (B 6826 to 12642); no goal strip; score 1-0 | Pass |
| Final 1 s after a goal, again at 04f2a88 | FINAL note is the last thing shown | FINAL note from 1015 to 6829 ms (B 1006 to 6817); no goal strip; score 1-0 | Pass |
| Goal alone, again at 04f2a88 | Goal strip | Strip at 2650 ms (B 2644) | Pass |
| Two goals 1 s apart, again at 04f2a88 | Newest goal's strip only | "GOAL · 9 K. DIAZ · 1'" at 3656 ms in both designs; score 1-1 | Pass |
| Goal 4.5 s after a red card, at 04f2a88 | The goal is newer, so its strip shows | "PLAYING WITH 10" at 5823 ms (B 5819), then the goal strip at 7158 ms (B 7156) | Pass |
| Accent lines during the callout, goal strip and card strip | None | None in either design | Pass |

### Soccer panel and sport switch

| Check | Expected | Measured | Result |
|---|---|---|---|
| Name in the Player box, then a goal with `player: ''` | Strip shows the name; the box clears | "GOAL · 8 J. SMITH · 1'"; box and pending name empty, with the box still focused | Pass |
| Coach, yellow, 2nd yellow, red, then one of each removed | Coach not counted and unticked after use | 0 and 0 after the coach card; then 1 yellow and 2 sent off; then 0 and 1 | Pass |
| Start, Stop, -1m, Final, period dropdown, PK buttons, Goal -1 | Each changes the game | Each did | Pass |
| Panel width at 320 px | No sideways scroll | `scrollWidth` 303; nothing past the edge | Pass |
| Basketball to soccer to basketball to soccer by loading packs | Banner names the sport, a confirm, then the bug, panel and state switch | "This switches the scorebug to soccer." (or basketball); canceling changed nothing; one bug on the page each time | Pass |

### Setup page and package

| Check | Expected | Measured | Result |
|---|---|---|---|
| Sport and design switches | Preview, background, rules, buttons and key previews follow | All followed for both sports in both designs; one bug in the preview | Pass |
| Four basketball packs (Willow Glen C; Willow Glen B, JV, changed rules; Leigh B; Leigh C with no logo) | Same `game.json` and logo bytes as main | Same bytes and same file names; the zips differ only in their timestamps | Pass |
| Basketball pack made after a visit to soccer | Same as main | Same bytes | Pass |
| `npm run pack` | Plugin file builds | 357,232 bytes, 54 files, version 1.1.0.0 | Pass |
| `npm run validate` | Passes | Passed | Pass |

### Not covered here

The Stream Deck profiles and keys, OBS, and the Mac install are left for the hardware session.
