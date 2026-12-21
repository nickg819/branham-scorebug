# Volleyball test log

December 21, 2026. Branch `volleyball` at bbffb9e (`test: Branham's short name is BHS`), built with `npm run build`; the dev hub ran from `dist/`.

Method: headless Chrome, `/bug` at 1920 x 1080 and the setup page at 1500 px wide from a static server over `site/`. Packs were made on the setup page (Willow Glen preset, Varsity design C, Varsity design B, JV design C), downloaded, unzipped and loaded the way the operator does. Actions were posted to the hub's `/action`. Nothing here was run in OBS or on a Stream Deck, and the tab was in front throughout. The suite, `tsc`, build and validate were run after the final review fixes (see the end).

## Results

| Check | Result | Measured |
|---|---|---|
| Basketball and soccer, packs C and B: one score or goal, one foul or card, one period change | Pass | Counts and text as before (1ST QTR to 2ND QTR, FOUL strip, YELLOW CARD strip, 1ST HALF to HALFTIME). One `.bug` on the page, no set cells, set strip or serve ball left from a volleyball pack loaded first |
| Varsity C: set 1 with ace, kill, block calls | Pass | Strips "ACE · 8 J. SMITH", "KILL · 12 A. LEE", "BLOCK · BRANHAM"; score 2-1 after three calls |
| Varsity C and B: red card on the opponent coach | Pass | 20-20 became 20-21; strip "RED CARD · WILLOW GLEN COACH · POINT BRANHAM" |
| Timeout that runs out | Pass | 0:59 at start, 0:29 at 31 s; at 62 s the countdown and strip were gone, `timeout` null, Willow Glen at 1 of 2 used. Same in B ("TIMEOUT · WILLOW GLEN · 1 LEFT") |
| Substitution strip | Pass | No strip for subs 1 to 14; "BRANHAM · SUB 15 OF 18" through "SUB 18 OF 18", count stops at 18. EVERGREEN VALLEY and MENLO-ATHERTON strips fit (398 and 377 px in 1224 px) |
| Set win and break | Pass | C: callout "SET 1 BRANHAM WINS 25-22", then strip "BRANHAM WINS SET 1 · 25-22", center "SET 2 IN 2:55" counting down; B: 25-23 and "BRANHAM WINS SET 1 · 25-23". Set tab "SET 1 22-25" in C, set column in B |
| Next set | Pass | Strip "SET 2 · WILLOW GLEN SERVES", scores 0-0, sets-won marker kept (1) |
| Take back a point | Pass | Taking back the opponent's point at 25-24 (25-23 wins the set) clears a running timeout and starts the break countdown, as a rally does. Willow Glen's 22 became 21 (24-22 to 24-21) after one take-back; after set 3 ended 25-20, one take-back reopened it at 24-20 and the "SET POINT" tab came back |
| Match 3-1 | Pass | Sets 25-22, 18-25, 25-20, 25-17 (C); 25-23, 18-25, 25-20, 25-17 (B); "FINAL · BRANHAM WINS 3-1", center "FINAL" |
| Deciding set, C and B | Pass | `setSet` to index 4 from 2-2 shows "DECIDING / SET 5"; Next set from set 4 shows "DECIDING SET · TO 15 · BRANHAM SERVES"; 15-14 does not end the set; ended 17-15, "FINAL · BRANHAM WINS 3-2" |
| JV pack | Pass | `bestOf` 3; 25-18 and 25-20 ended the match, "FINAL · BRANHAM WINS 2-0" |
| Hub restart mid-timeout | Pass | `timeout` null after restart, score 10-8 and sets kept, clock held at 51.6 s (not running), no timeout strip |
| Hub restart mid-break | Pass | Countdown 180 s and running before; after restart 169.7 s with `runningSince` null, still 169.7 s five seconds later; set 25-8, sets-won 1, serve kept; Next set worked afterward |
| No entrance after restart | Pass | 247 samples at 40 ms: score constant (8-25), logo scale 1, visibility visible, no running animation after the timeout strip's exit |
| Hide then Show, B | Pass | 57 elements compared (position, size, opacity, transform, text) over five cycles, two after a forced garbage collection: 0 differences; 0 running animations after the entrance |
| Hide then Show, C | Pass | 68 elements, five cycles: 1 difference, the hidden note bar's sweep element (0 px wide before, 1352 px after). Screenshots before and after, plain and with a note, differ in 0 pixels by more than 8 levels, also after forced garbage collection |
| Entrance leftovers | Pass | Hide followed by Show 300 ms into the exit, and an immediate Hide plus Show: same layout as before in both designs |
| Switch design C to B to C to B to C mid-match | Pass | One `.bug` each time, class and element count match a fresh load (57 and 68); only difference is a hidden, expired note's text node |
| Pack without logos | Pass | Circle 78 x 78 (C) and 44 x 44 (B) in the team color with the short name, no image |
| Pack without mascots | Pass | EVERGREEN VALLEY 262.7 px in C and "EVG" in B; MENLO-ATHERTON 239.8 px in C; set and match callouts fit (scroll width equals client width) |
| Ten fast points | Pass | 10 posts with 0, 50 and 150 ms gaps: log +10 each time, score 0-10 shown and settled, no stuck callout. Ten posts mixing kills and points: 10 |
| Accent color on the bug, C and B, both teams | Pass | Accent #12ff34 on both teams and Willow Glen's real #fec64f: 0 hits in border (drawn ones), outline, box-shadow, background color and image, over 2598 (C) and 2166 (B) elements and pseudo-elements, across rest, timeout, note, calls, card, sub, set point, set callout, break and next set. Drawn lines are black, white at low opacity, or transparent |
| Setup page: basketball, soccer, volleyball x C, B x 5 levels (30 combinations) | Pass | The preview bug, background, rules block and key previews follow each choice. Varsity gives best of 5; JV, Frosh-Soph, Freshman and None give best of 3. Key previews: Opponent point, Branham point, Branham timeout. 0 hits for Willow Glen's accent in any border, outline, shadow or background in the previews. No page errors |
| Won-set cell color, C and B | Pass | Branham navy (#151d41), a near-black (#0d0d10), a maroon (#6b0f1a) and a bright yellow (#ffd21f) as the opponent, one set won by each side. Lifted to lightness .52 the navy cell is plainly visible on the dark center block and still reads as blue; at .42 the near-black cell nearly vanished, so .52 stays. Cells stay one solid team hue, never the accent |
| Give back, Hide/Show, notes | Pass | Give back on the running timeout ends it and stops the clock. A card posted while the bug was hidden left no message after Show. B: no empty outline beside a corner-box message; C: the set-point note clears the clock block |

## Known open problems

- The volleyball preview background is the drawn fallback (two flat bands, gray over tan), not a gym photo, because `volleyball.webp` is kept out of git. It is as designed but looks plain next to basketball and soccer.
- Changing design while a timeout is running puts the center block's TIMEOUT 0:59 on screen but not the timeout strip under it (B). The strip is posted once with the event.
- After a Hide and Show in C, the note bar's `.sweep` element stays at full width instead of collapsed. It sits inside the hidden note bar and does not show. The note bar is shared with basketball and soccer.
- After a design switch, a hidden note's text node can differ from a fresh load (empty or still holding the old text). Not visible.
- Not run: OBS, the Stream Deck, restart of OBS or the Stream Deck app.

## Final checks

`npx vitest run`: 50 files, 961 passed, 1 skipped. `npx tsc --noEmit -p .`: clean. `npm run build`: done. `npm run validate`: successful. The diff of `test/` against `sports-groundwork` removes no `expect(` line.
