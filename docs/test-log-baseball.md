# Test log: baseball and softball, browser

December 21, 2026. Branch `baseball` at 6f562e2, built fresh. Other sports were compared with `sports-groundwork`, built in a separate folder.

Method: Chrome with `/bug` at 1920 x 1080 and `/control` at 320 x 900, on dev hubs and a static server for the setup page, all on this branch's own ports. Timed runs used one recorder inside the bug page that samples every frame, so times are from the first press and good to about one frame (17 ms). After every step the check compared what the hub's `/state` says (inning, half, phase, count, outs, bases, runs by team, line score on, visible) with what the page shows (score cells, inning cell, count, lit outs, lit bases, bat marker, line score, strip text, FINAL text). Screenshots of the main moments were looked at, not only measured. Nothing here was run in OBS or on a Stream Deck.

## Other sports, before and after baseball

Basketball and soccer, designs C and B. Each had one scoring action (basketball +2 for Branham, soccer goal with a player name) and one period change, then 9 seconds to settle. Three runs of each were compared: `sports-groundwork`, this branch on a fresh hub, and this branch after a baseball pack had been loaded and played (a double, a home run, line score up) with the bug page left open while the next pack loaded.

| Check | Expected | Seen | Result |
|---|---|---|---|
| Position, size, font size, opacity and text of every bug element | Same in all three runs | Basketball C 53 elements, B 50; soccer C 34, B 33. No element differs in any pair of runs | Pass |
| Score and period in the state | Same | Basketball 2-0, period 2; soccer 1-0, halftime; same in all runs | Pass |
| Baseball left on screen | None | Bug class is `bug c`, `bug b`, `bug soccer c` or `bug soccer b` only; no diamond, count, strip or line score element is present; the baseball stylesheet is loaded but matches nothing | Pass |

## Baseball, design C (Leigh pack, 7 innings)

| Step | State | Screen and timing | Result |
|---|---|---|---|
| Start, entrance | Top 1, 0-0, no outs | Match | Pass |
| Called strike 3 | 1 out, count cleared | "Looking" stamp from 215 ms, full by 380 ms, gone by 1815 ms; inning cell back at 1798 ms | Pass |
| Ball, strike | 1-1 | Match | Pass |
| Three walks, then a fourth | Bases loaded, then 1-0 | Strip "WALK", then "WALK · RUN SCORES"; score 1 | Pass |
| Double, batter named | Runners on 2nd and 3rd | Strip "DOUBLE" plus the batter name | Pass |
| Bases cleared, runner on 1st, home run | Two runs, 3-0 | HOME RUN callout from 128 ms, wipe at 2764 ms, strip "2-RUN HOME RUN", score counts up 2 then 3, callout removed at 3148 ms | Pass |
| Pitching change, then 12 pitches and Show pitcher | Pitcher recorded | Strips "PITCHING CHANGE · NOW PITCHING" with the pitcher name, and "PITCHING" with the name and "12 PITCHES" | Pass |
| Third out (in play) | Break, line score on | Inning cell "MID 1" and line score at the third press; line score gone about 5.8 s later | Pass |
| Third out by a called strike | Break after the stamp | Line score appears at 1716 ms, as the stamp ends; the same in design B | Pass |
| Next half | Bottom 1, line score down | Bat marker moves, arrow down, line score gone at 129 ms | Pass |
| Top of the 5th, Branham +10, three outs, Next half | FINAL, run rule | Break "MID 5"; at the press FINAL appears with strip "FINAL · BRANHAM WINS 10-0 · RUN RULE", cell "F/5", line score up for 5.9 s; state `endedBy` is `run` | Pass |
| Final, Undo final from the break (three outs) | Back to the break, outs kept, line score down | "MID 5", line score gone, state `break`, outs 3 | Pass |
| Top of the 7th, Branham ahead 1-0, one out, runner on 3rd, Next half | FINAL without the third out (R17) | State `final`, `endedBy` `reg`, inning 7 top, outs 1; the bug shows FINAL | Pass |
| Final again from that FINAL | Back to the same half in play, outs and runner kept (R18) | State `play`, top 7, outs 1, runner on 3rd, count clear; the bug's FINAL text gone | Pass |
| Away run +1, then an away home run | The home run counts for away | Away 3, Branham 1 (the run, then the runner and batter) | Pass |
| Evergreen Valley home run callout and final strip | Long name not cut off | "HOME RUN EVERGREEN VALLEY" in full; FINAL strip and plate in full | Pass |

## Baseball, design B

The same key events (called strike 3, walks, run on a walk, double, home run, pitching change, pitcher strip, third out with the line score, Next half, run rule FINAL, Undo final).

| Check | Seen | Result |
|---|---|---|
| Every step, state against screen | All matched | Pass |
| Timings | Stamp 224 to 1825 ms, home run callout 119 to 3122 ms, line score up at the third out | Same as C, within 15 ms | Pass |
| Run rule | "FINAL · BRANHAM WINS 10-0 · RUN RULE", cell "F/5"; Undo final returns to "MID 5" | Pass |

## Hide and Show, both designs

| Check | Seen | Result |
|---|---|---|
| Hide then Show with runners on 1st and 3rd, 2-2 count, one out | Hidden at 615 ms (C) and 459 ms (B), visible again at the Show press; runners, count and outs unchanged | Pass |
| Same with the line score up | The line score leaves with the first press (R15), returns when shown again; state `line.on` stays true throughout | Pass |
| Hide 1 s into a home run callout, Show 2.4 s later | Callout cleared at the Hide press and the score showed 3; after Show the score counts up from 0 to 3 as on a fresh entrance; no stale callout or strip | Pass |

## Softball playoff (Willow Glen, both designs)

| Check | Seen | Result |
|---|---|---|
| Rules from the pack | Softball, playoff, second run rule 15 from the 3rd, tiebreaker from the 10th, no pitch limit | Pass |
| Tie 1-1 after 9, Next half | Top 10 starts with a runner on 2nd and strip "TIEBREAKER · RUNNER ON 2ND" on the away side; the dock says the same | Pass |
| End of the top 10, Next half | Bottom 10 starts with a runner on 2nd and the strip on the home side | Pass |
| Home run by a named batter with the runner on 2nd | 3-1; the dock reads "Walk-off: BRANHAM leads. Press Final." and Final is highlighted; the bug shows no walk-off wording until Final | Pass |
| Final | "FINAL · BRANHAM WINS 3-1", cell "F/10", line score up 5.9 s; `endedBy` is `walkoff` | Pass |
| Final on a tie in the 10th (earlier try) | "FINAL · TIE", "F/10" | Pass |

## Restart and reload (Evergreen Valley, both designs)

Bug page left open. Before: 1-0, 2-1 count, one out, runners on 1st and 2nd, line score up.

| Check | Seen | Result |
|---|---|---|
| Hub stopped | Screen keeps its last frame | Pass |
| Hub started with the same data folder, 9 s watched | Score, count, outs and runners return exactly; state line score off and screen line score off; the page shows no entrance (root and logos stay at full opacity; only the strip that was up leaves and the line score hides) | Pass |
| Next pitch after restart | 2-2, matched | Pass |
| Page reload mid-inning (1-1 count, runners on 1st and 2nd) | State and screen match; the entrance plays, as for any new page load | Pass |

## Setup page

Chrome at 1440 x 1000, Basketball, Soccer and Baseball, each with design C and B.

| Check | Seen | Result |
|---|---|---|
| Mode field | Present only for Baseball; gone again on Soccer and Basketball, back on Baseball with the earlier mode kept | Pass |
| Baseball, Varsity, regular | Run rule 10 from the 5th, second rule off, tiebreaker off, pitch limit 110 | Pass |
| Baseball, JV | Pitch limit 90, nothing else changes | Pass |
| Baseball, playoff | Same rules as regular | Pass |
| Softball, regular and playoff | Second run rule 15 from the 3rd; pitch limit field hidden; tiebreaker 0 (regular) or 10 (playoff); JV changes nothing | Pass |
| Preview follows | Baseball shows a night field with a white ball marker; softball shows the photo and a yellow marker; design B and C both follow | Pass |
| Key previews | Three baseball keys (BALL, STRIKE, BHS +1) for both modes and both designs | Pass |
| Two-color lines in the baseball preview | None. The plate's bottom border is transparent; no underline or outline; basketball and soccer previews keep the shapes they had before | Pass |

## Dock at 320 px beside the bug (Willow Glen, both designs)

One half-inning from dock clicks only: Ball, Strike, Foul, Called strike 3, a typed name with Single, Walk, Double, Ball, Foul, Out in play twice, Next half.

| Check | Seen | Result |
|---|---|---|
| State against screen after each of the 13 steps | All matched in both designs | Pass |
| Typed name | Strip "SINGLE" plus the typed name; the box empties after the press | Pass |
| Third out | Dock heading "MID 1", the Play card reads "BRANHAM at bat" (the team coming up), count fixes disabled; line score on the bug | Pass |
| Width | Dock `scrollWidth` 320 at every step | Pass |

## Notes for follow-up (not failures of the checks above)

1. A double or triple with no name shows no strip, and the earlier strip stays up (a nameless single and a nameless walk do show one). The code does this on purpose (`who ? strip : []`), so it is a design question.
2. A double or triple clears the runners ahead of the batter without scoring them; the operator adds those runs with Run +1. In the scripted game two runners were dropped this way, and the operator cleared the bases by hand before the home run.
3. When a single run is added, the new score shows for one frame, then the old score for about 150 ms, then counts up. `sports-groundwork` does the same for a basketball point (119 ms new, 135 ms old, 285 ms new), so it is not new here.
4. The dock page asks for `/favicon.ico` and gets a 404. `sports-groundwork` does the same.

## Not checked

- Stream Deck hardware: no key was pressed, and the profile switch was not seen.
- OBS 31 and its browser source; this was Chrome only.
- A Mac, and any other browser.
- Intentional walk, hit by pitch and reached on error on the bug.
- The pitch limit warning in the dock beyond what the setup page shows.
- Frame-by-frame timing of other sports against `sports-groundwork`; they were compared at rest, 9 s after each action.
- The commands in step 7 (tests, type check, build, validate) and the diff against `sports-groundwork`; those run separately.
