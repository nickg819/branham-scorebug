# Baseball and softball rules for the scorebug

Date: December 20, 2026
Covers: NFHS baseball and NFHS fast-pitch softball, with California (CIF) and Central Coast Section (CCS) adoptions. Branham plays in the Blossom Valley Athletic League (BVAL).
Prototype: `mockups/baseball-prototype.html` (one prototype with a Baseball | Softball switch in its game rules).

This is a reference for the scorebug and its operator, not a rule book. It covers only what the bug shows or what changes how the operator runs it. The game is the same shape in both sports, so one bug serves both; the differences are in the game-ending rules, the extra-inning tiebreaker and pitch limits.

## Sources

- CCS 2025-26 Baseball Bylaws, Section 7 (rules, game-ending procedures, 10-run rule) and the CIF baseball bylaws 1500 and 1501 printed with them (pitching limits and pitch count): https://cifccs.prestosports.com/sports/bsb/2025-26/baseball_bylaws_2026.pdf
- CCS 2025-26 Softball Bylaws, Section 6 (rules, 10-run and 15-run rules, tiebreaker) and Section 18 (CCS tiebreaker rule): https://cifccs.prestosports.com/sports/sball/2025-26/softball_bylaws_2025-26.pdf
- CCS baseball and softball pages (bylaws, bulletins, 2026-27 dates): https://cifccs.prestosports.com/sports/bsb/index and https://cifccs.prestosports.com/sports/sball/index
- NFHS and Little League softball rules comparison, 2026 (NFHS game length, run rule, tiebreaker, conferences): https://www.littleleague.org/wp-content/uploads/2017/12/nfhs-sb-comparison-2026.pdf
- NFHS 2027 baseball rules changes, as reported by the Texas Baseball Coaches Association (optional runner-on-second tiebreaker): https://www.tbca.org/post/nfhs-announces-2027-high-school-baseball-rules-changes
- NFHS 2027 baseball rules changes press release (IHSAA copy): https://idhsaa.org/asset/BASEBALL/2027%20Baseball%20Rules%20Changes%20Press%20Release.pdf
- NFHS 2027 softball rules changes: https://nfhs.org/stories/one-way-electronic-communications-allowed-for-pitchers-under-2027-high-school-softball-rules-changes
- NFHS baseball rule 4-2 (ending a regulation game), secondary summary: https://baseballrulesacademy.com/official-rule/nfhs/rule-4-section-2-ending-a-regulation-game/
- NFHS rules pages: https://nfhs.org/sports/baseball/rules and https://nfhs.org/sports/softball/rules (the rule books themselves are sold, not posted)

The NFHS rule books in force for the spring 2027 season are the 2027 books. nfhs.org and cifccs.org refused automated reads; the CCS documents were read through the prestosports.com mirror of the CCS site.

## Game structure

| | Baseball | Softball (fast pitch) |
|---|---|---|
| Regulation length | 7 innings | 7 innings |
| Shortest complete game | 5 innings, or 4 1/2 if the home team leads | Same |
| Halves | Visitors bat in the top, home in the bottom | Same |
| Outs per half-inning | 3 | 3 |
| Balls for a walk | 4 | 4 |
| Strikes for a strikeout | 3 (a foul is a strike until 2 strikes; a dropped third strike can still put the batter on base) | Same |
| Bottom of the last inning | Not played if the home team leads after the top half | Same |

- **Walk-off:** in the bottom of the 7th or any extra inning, the game ends the moment the home team takes the lead. On a game-ending home run, every runner and the batter score; on any other walk-off hit, the game ends when the winning run scores.
- **Doubleheaders:** state associations may allow 5-inning JV games in softball. The bug's innings setting covers this.
- **Batter on the bug:** the operator does not need lineups. The bug shows the inning, half, count, outs and runners; names appear only in event strips.

## Clock

- There is no game clock in either sport. The bug has no clock cell; the center block holds the inning, count and outs instead.
- NFHS has no time limit in either sport. Time limits exist only where a league or tournament adopts one (common in pool-play tournaments). The prototype does not track time.

## Scoring

- One run per runner who touches home. Runs are entered by the operator, one at a time or all at once for a home run.
- The line score (runs per inning, then total runs, hits and errors) is the standard secondary display. Hits and errors are the official scorer's calls; the operator enters them.
- A run does not count if the third out is a force out, the batter-runner is out before reaching first, or a runner is out on an appeal; the operator simply does not add it.

## Overtime and tiebreaks

- **Extra innings:** a game tied after 7 innings continues one full inning at a time until one team leads at the end of an inning (or the home team takes the lead in the bottom).
- **Baseball tiebreaker:** NFHS baseball has no tiebreaker by default. For 2027, NFHS added an option for state associations that use a tiebreaker: begin each extra half-inning with a runner on second base, the player who is scheduled to bat last in that half-inning. I found no CIF or CCS adoption. The CCS baseball bylaws link a separate "CCS Tiebreaker and Suspended Game Policies" document that I could not open.
- **Softball tiebreaker (the "international" or "ASA" tiebreaker):** NFHS leaves it to state adoption. CCS playoffs use it: "Starting with the top of the tenth (10th) inning, and each half inning thereafter," the half-inning begins with the player scheduled to bat last placed on second base (if the 5th batter leads off, the 4th batter goes to second; a substitute may run). Leagues often start it in the 8th inning in the regular season; BVAL's rule is not confirmed.
- **What the bug does:** when a half-inning starts at or after the tiebreaker inning, the bug puts a runner on second and shows "TIEBREAKER: RUNNER ON 2ND".

## Timeouts

- Neither sport has team timeouts. Conferences are limited but are not shown on air:
  - Baseball: the defense gets 3 charged conferences in a 7-inning game without removing the pitcher (plus 1 per extra inning); the offense gets 1 per inning.
  - Softball: the defense gets 3 charged conferences per 7 innings (the 4th removes the pitcher; plus 1 per extra inning); the offense gets 1 per inning.
- The bug has no timeout controls.

## Penalties and cards shown on air

- No cards or team fouls. Ejections are rare and go in the note bar as plain text if the crew wants them.
- **Pitch count (baseball only, CIF bylaw 1501):** varsity pitchers may throw at most 110 pitches in a game (90 for freshman, frosh-soph and JV) and may finish the batter they are facing when they reach the limit. Rest days follow from the count: 1-30 pitches need no rest, 31-50 one day, 51-75 two days, 76 or more three days. Intentional walks with no pitches and balks without a delivery do not count. A violation forfeits the game. CIF bylaw 1500 also caps a pitcher at 30 outs and 3 appearances per calendar week.
- **Softball has no pitch limits** under NFHS or CIF.
- **My call on pitch counts:** the bug does not show pitch limits. Broadcasts show a pitcher's count in a pitcher strip ("47 PITCHES"), not as a limit. The prototype counts pitches from the operator's Ball, Strike, Foul, Out and Hit buttons, shows the count and the 110 limit in the panel, and puts the count on air only when the operator shows the pitcher strip or makes a pitching change.

## Game-ending rules

| | Baseball | Softball |
|---|---|---|
| Run rule, NFHS | None by rule; NFHS 4-2-2 lets a state association adopt one | 15 runs after 3 innings (2 1/2 if home leads) and 10 runs after 5 (4 1/2 if home leads) |
| Run rule, CCS playoffs | 10 runs after 4 1/2 (visitors behind) or after 5 complete innings | 10 runs after 5 complete innings, 15 runs after 3 complete innings |
| Run rule, BVAL regular season | Not confirmed (10 after 5 is the common league adoption) | Not confirmed |
| Called game (weather, darkness) | CCS playoffs: before 5 innings it is suspended and resumed later; after 5 it is final unless tied, and a tie is resumed | Not stated in the CCS softball bylaws |
| Tie at the end of a called regular-season game | Stands as a tie unless the state or league adopts a procedure (NFHS 4-2-4) | Same |

- A run rule applies at the end of the half-inning, or immediately when the home team reaches the margin while batting in the bottom of a qualifying inning.
- The bug shows FINAL with the inning count for extra innings ("F/9") and names the winner in the note bar.

## CIF/CCS differences

- CCS playoffs use current NFHS rules in both sports.
- Baseball: CCS adopts the NFHS 10-run text (4 1/2 or 5 innings) for playoffs and suspends, rather than ends, games called before 5 innings.
- Softball: CCS playoffs add the 15-run rule after 3 innings and the tiebreaker from the 10th inning.
- Baseball pitch count and weekly out limits are CIF state bylaws; every section must use them.
- 2026-27 CCS softball dates: practice February 1, 2027; games from February 22, 2027; 27 contests at most.

## Unconfirmed items

- BVAL regular-season run rules and extra-inning tiebreaker for both sports (no BVAL bylaws found online). The prototype defaults to the CCS playoff numbers and lets the operator change them.
- The CCS baseball tiebreaker and suspended-game policy document (linked from the bylaws, not readable here), and whether CIF or CCS adopted the 2027 NFHS runner-on-second baseball option.
- The exact NFHS softball rule text for the run rule; the 15-after-3 and 10-after-5 numbers come from the 2026 NFHS and Little League comparison and match the CCS bylaws.
- 2026-27 CCS bylaws: only the 2025-26 versions were posted in December 2026. Section numbers and dates may change; the rules above did not change between recent years.
- Whether CIF NorCal regional games use the same run rule and tiebreaker as CCS.

## What the scorebug must show

- [ ] Both teams' runs, Branham always home (bottom row in B, right plate in C)
- [ ] Inning number with a top or bottom arrow, and which team is batting
- [ ] Between halves: MID or END and the inning number
- [ ] Count: balls (0-3) and strikes (0-2)
- [ ] Outs (0-2, with the third out shown as the inning ends)
- [ ] Runners on first, second and third (a base diamond)
- [ ] Extra innings without a special label (the inning number goes past 7)
- [ ] Tiebreaker runner placed on second, with a short strip saying so
- [ ] Moments: home run (and grand slam), run scored, strikeout (swinging K and looking backward K), walk, inning over
- [ ] Pitching change strip and an on-demand pitcher strip with pitch count
- [ ] Line score row on demand: runs by inning, then R, H, E
- [ ] FINAL, with F/9 style for extra innings, and the result in the note bar
- [ ] Operator note bar, as in basketball and soccer
- [ ] Game rules the operator can edit: sport, game type, innings, two run rules, tiebreaker inning, pitch limit
