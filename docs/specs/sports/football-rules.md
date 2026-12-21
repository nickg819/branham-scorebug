# Football and girls flag football rules for the scorebug

Date: December 20, 2026
Covers: NFHS 11-player football (2026 rules book) and NFHS girls flag football (2026-27 rules book), with California (CIF) adoptions and what could be found for the Central Coast Section (CCS). Branham plays in the Blossom Valley Athletic League (BVAL).
Prototype: `mockups/football-prototype.html` (one prototype with a Football | Flag football switch in its game rules).

This is a reference for the scorebug and its operator, not a rule book. It covers only what the bug shows or what changes how the operator runs it. Both games share the same shape on screen: four timed quarters, a ball that one team has, a down and a distance, and scores that come in 6, 2 and 1 point steps. One bug serves both; the differences are in the field, the line to gain, the try, the clock and the mercy rule.

## Sources

Tackle football:

- NFHS 2026 Football Rules Changes (final, April 2026): https://a-us.storyblok.com/f/1022696/x/b38f3c3f62/2026-nfhs-football-rules-changes-final-april-2026.pdf
- NFHS General Instructions for Football Game and Play Clock Operators (final, April 10, 2026): https://a-us.storyblok.com/f/1022696/x/645d2a98b5/2026-nfhs-general-instructions-for-football-game-and-play-clock-operators-final-4-10-26.pdf
- NFHS football rules page (the rule book itself is sold, not posted): https://nfhs.org/sports/football/rules
- CIF Southern Section memo, "Changes for the 2011 Football Season," May 3, 2011, with the CIF Federated Council's statewide running-clock rule: https://cifss.org/wp-content/uploads/2015/06/NEW-FOOTBALL-RULES-CHANGES-YOU-NEED-TO-KNOW1.pdf
- California football officials' clock operator presentation, July 29, 2025 (halftime and running-clock practice): https://cfoa.com/downloads/2025-Clock-Operator-Presentation.pdf
- 2025 NFHS football rules changes, state association summary: https://education.delaware.gov/diaa/2025/04/07/player-equipment-changes-highlight-2025-high-school-football-rules-revisions-2/

Girls flag football:

- CIF "By State Adoption" 2025, girls flag football rule interpretations (field, overtime, mercy, halftime, no kicking, tries): https://www.partletonsports.com/wp-content/uploads/2025/08/2025-CIF-Rule-Interpretations.pdf
- CIF Southern Section Blue Book 2026-27, Article 210 ("Girls Flag Football will use the 2026 NFHS rule book"): https://cifss.org/wp-content/uploads/2026/07/Flag-Football-2026-27-Blue-Book.pdf
- CIF Southern Section 2026-27 Girls Flag Football Preview (section mercy rule and overtime procedure): https://cifss.org/wp-content/uploads/2023/03/26-27-GFF-Preview-8.26.26.pdf
- NFL FLAG summary of the eight NFHS flag football changes for 2026-27: https://playfootball.nfl.com/news-events/news-and-features/nfhs-announces-new-flag-football-rules-for-2026-27/
- NFHS girls flag football training summary, based on the 2025-26 rules book (CIAC): https://ciacsync.fpsports.org/resources/Tournament%20Info/Flag%20Football%20Girls/NFHS%20Girls%20Flag%20Football%20-%20Training%20Summary.pdf
- MaxPreps, "15 big flag football rule changes in California for 2025": https://www.maxpreps.com/news/0PEnwfGjqEWd9JrdvpcMTQ/15-big-flag-football-rule-changes-in-california-for-2025.htm
- Tennessee's 2026-27 adoption table, which lists every NFHS flag football state-adoption option: https://cms-files.tssaa.org/documents/tssaa/2026-27/2026-27-NFHS-Flag-Football-Rules-TN-Adoption.pdf
- Sports Destinations summary of the first NFHS flag football book (zone to gain, scoring): https://www.sportsdestinations.com/sports/football/need-details-new-nfhs-flag-football-rules-here-36237

The books in force in December 2026 are the 2026 NFHS Football Rules Book (fall 2026 season) and the 2026-27 NFHS Flag Football Rules Book. nfhs.org and the CCS site refused automated reads, so neither book's text was read directly; facts below come from NFHS-issued documents, CIF and CIF-SS documents, and state association summaries. Facts taken from general rule-book knowledge and not re-read this session are marked in Unconfirmed items.

## Game structure

| | Football (11-player) | Girls flag football |
|---|---|---|
| Players | 11 a side | 7 a side (may finish with 5 if no substitutes, 2026-27) |
| Periods | Four 12-minute quarters | Four 12-minute quarters (NFHS since 2025-26; was two 24-minute halves) |
| Between 1st-2nd and 3rd-4th | 1 minute | 1 minute |
| Halftime | 15 minutes by NFHS, followed by a 3-minute warm-up. A California officials' guide sets 17:00 for varsity, then 3:00. | 5 minutes (CIF adoption, 2025) unless CIF consents to longer; NFHS default 10 |
| Field | 100 yards between goal lines, 10-yard end zones | CIF uses NFHS field diagram #1: 80 yards between goal lines, 40 yards wide, 10-yard end zones |
| Line to gain | 10 yards from where the series starts (or the goal line) | The "zone line-to-gain": the next 20- or 40-yard line ahead of the ball's foremost point when the series starts (lines at each 20, midfield at the 40). It stays fixed for the series. |
| Downs | 4 | 4 |
| Start of each half | Kickoff | Scrimmage play from the offense's own 14-yard line |
| After a score | Kickoff by the scoring team | Opponent snaps from its own 14 |
| Kicking | Kickoffs, punts, field goals, kicked tries | CIF: no place kicking, no field goals, no goal posts; punts must be declared |

**Ball spot on the bug:** tackle football names the half the ball is in and the yard line, 1 to 50 ("BALL ON WG 35"). Flag football works the same way on its 80-yard field, so the middle of the field is the 40 and lines run 1 to 40 on each side. The bug says "MIDFIELD" there rather than "40," which would read as a mistake to a viewer used to tackle football.

**Flag football, new for 2026-27 (NFHS):**

- **Comeback possession.** After a score and try, a team that is trailing may choose to keep the ball. It takes over on 4th down at its own 20.
- **After a safety,** the team whose goal line was involved puts the ball in play by a scrimmage kick from its own 20 (it used to be a snap by the other team from its own 30).
- Charged timeouts go from two to three per half (see Timeouts).
- A fourth field size is offered to states; instant replay is allowed in state postseason games by state adoption. Neither changes the bug.

## Clock

### Football

- **Game clock counts down** from 12:00 each quarter, and runs and stops by the usual NFHS rules. It stops for an incomplete pass, a runner out of bounds, a first down (briefly; the referee winds it on the spot), a score, a touchback, a flag, a fourth-down play, change of possession and any timeout. After a stop it starts on the ready-for-play signal or on the snap, depending on why it stopped. The operator reproduces all of this by hand with Start and Stop; the bug only mirrors the stadium clock.
- **The try is untimed.** The clock does not run during a try.
- **A period ends at 0:00** only when the referee says so; an untimed down can extend a period with 0:00 on the clock.
- **Play clock:** 40 seconds after a down ends, 25 seconds after an administrative stoppage (a score, a timeout, a penalty, a change of possession, the start of a period, a measurement and others). The NFHS instructions say the game clock and play clock need separate operators, and neither should run the scoreboard.
- **Overtime has no game clock.** The play clock stays on.
- **No two-minute warning** in NFHS tackle football.

### Girls flag football

- **Running clock** for most of the game. Under 2:00 in each half it stops as in tackle football: incomplete passes, out of bounds, first downs (restarts on the referee's signal), and at scores, timeouts, penalties and changes of possession throughout.
- **Two-minute timeout:** at the first dead ball under 2:00 of the 2nd and 4th quarters the officials stop play. CIF makes it a 60-second timeout; the clock restarts on the next snap.
- **Try is untimed**, as in tackle football.
- **Play clock:** CIF's 2025 overtime text refers to "the 25/40 second play clock," and an Arizona timing guide uses 25 seconds. The exact flag value was not confirmed.
- **Overtime has no game clock.**

### Play clock on the bug: not shown

The play clock stays off the bug, by decision:

1. NFHS wants the play clock run by its own operator, separate from the game clock and the scoreboard. The Branham crew is one operator; a third clock would be run badly or not at all, and a wrong play clock on air is worse than none.
2. Its 40 and 25 second resets follow officials' signals (the "pump" to reset to 25 or 40) that the press box cannot always see.
3. Where a stadium has visible play clocks, they show up in the camera shot behind the end zones anyway.
4. Broadcast practice: the game clock should be the dominant clock (Staturdays), and high school streams rarely carry a play clock. NFL bugs do, but they have a feed from the stadium system.
5. NFHS recommends turning visible play clocks off whenever a running-clock rule applies, so it would vanish late in lopsided games.

If the stadium ever offers a data feed, a small boxed play clock beside the game clock is the place for it (as in the NFL inspiration screenshot).

## Scoring

| Score | Football | Flag football |
|---|---|---|
| Touchdown | 6 | 6 |
| Field goal | 3 | 3 only where the state adopts kicking; CIF does not, so none |
| Safety | 2 (to the defense) | 2 (to the defense) |
| Try, 1 point | Kick (PAT) from the 3-yard line | Run or pass from the 3-yard line (moved up from the 5 in 2025) |
| Try, 2 points | Run or pass from the 3-yard line | Run or pass from the 10-yard line |
| Defense scores on the try | Not possible: the try ends when the defense gains possession | Not possible: CIF says only the offense may score on a try; a turnover is a dead ball |

- **After a touchdown** the scoring team attempts one try, unless the touchdown ended the game (a walk-off touchdown in overtime or at 0:00 of the 4th quarter needs no try).
- **Flag try choice:** the offense declares 1 or 2 before the snap. A defensive foul on an unsuccessful try lets it change its choice.
- **After a safety in football,** the team scored upon free-kicks from its own 20 (kick or punt).

## Overtime and tiebreaks

### Football

- NFHS leaves the tiebreaker to each state association; the NFHS book prints a suggested procedure (often called the Kansas plan): each team gets a series from the opponent's 10-yard line, first and goal, with the goal line as the line to gain, followed by a try after a touchdown; extra periods repeat until one team leads at the end of a period.
- **CIF/CCS:** CCS playoff games are played this way in practice (game reports describe "turns with the ball at the opponent's 10-yard line with four downs to score").
- **Timeouts:** one per team per overtime period; regulation timeouts do not carry over.
- **Intermission:** 3 minutes after regulation, 2 minutes between overtime periods (NFHS clock instructions).
- **No game clock** in overtime. The clock cell shows OT, 2OT and so on.
- The bug needs: the overtime number, the down and distance (always "& GOAL," since the goal line is the line to gain), ball spot, possession and timeouts.

### Girls flag football

The two CIF documents found disagree, and CCS's own procedure was not found:

- **CIF state adoption (2025):** varsity games tied after the 4th quarter go to overtime; JV and frosh only if coaches and officials agree beforehand. Each extra period is one possession per team snapped from the opponent's 20-yard line, with the goal line as the line to gain. One timeout per team per extra period. From the 3rd overtime on, a touchdown must be followed by a 2-point try. No game clock; play clock on.
- **CIF Southern Section (2026-27):** 1st overtime is a series from the opponent's 10 plus a try for each team; from the 2nd overtime on, teams alternate single tries from the 3-yard line until one scores and the other does not. One timeout per team for all of overtime.

The prototype offers both: an overtime start spot (20 or 10) and the number of the overtime from which a 2-point try is required.

## Timeouts

| | Football | Flag football |
|---|---|---|
| Per team, per half | 3 | 3 (NFHS 2026-27; was 2 in 2025-26, and CIF used 2 in 2025) |
| Carry over to the 2nd half | No | No |
| Length | 1 minute | 1 minute |
| Overtime | 1 per team per overtime period; regulation ones do not carry over | CIF 2025: 1 per extra period. CIF-SS 2026-27: 1 for all of overtime |
| Officials' timeouts | Injury, equipment, measurement; not charged | Same, plus the 60-second two-minute timeout in each half (CIF) |
| TV/radio timeouts | Only by state association approval | CIF: none unless CIF authorizes |

The bug shows the timeouts each team has left in the current half as three bars under the team, as basketball does.

## Penalties and flags shown on air

Penalties are not counted like fouls or cards; the broadcast shows them as they happen:

- **FLAG:** the moment a flag is thrown, the bug shows FLAG in yellow where the down and distance usually sit, until the operator clears it. This matches network practice and tells a viewer why play has stopped.
- **The call:** once the referee announces it, the strip names the foul, the team and the yardage ("PENALTY · HOLDING · WILLOW GLEN · 10 YARDS"), or that it was declined or offset.
- **Enforcement** moves the ball and may change the down: half the distance to the goal when the full penalty would take the ball more than halfway there; some fouls also carry an automatic first down (roughing the passer, roughing the kicker) or a loss of down (intentional grounding, illegal forward pass).
- **Common NFHS yardages:** 5 yards for false start, encroachment, offside, delay of game, illegal formation, illegal motion or shift, intentional grounding (plus loss of down); 10 yards for holding and illegal block in the back; 15 yards for pass interference, personal fouls, facemask, horse-collar, chop block, clipping, roughing the passer (plus first down), and unsportsmanlike conduct. NFHS pass interference carries no automatic first down and offensive pass interference no loss of down (both since 2013).
- **Flag football yardages** (2025-26 NFHS summary): 5 yards for pre-snap fouls (false start, offside, encroachment, illegal formation, delay of game); 10 yards for running-play fouls (illegal use of hands, which now covers flag guarding, holding, illegal contact). Intentional grounding carries a loss of down. Other flag yardages are left for the operator to type.
- **Disqualifications** (targeting, two unsportsmanlike fouls, fighting) are told in the strip only.

## Game-ending rules

### Football: running clock (CIF, statewide)

The CIF Federated Council adopted this for all regular and postseason games from 2011, under NFHS 3-1-2 and 3-1-3:

1. Before the 4th quarter, the coaches and referee may agree to a running clock once the margin reaches 35 points.
2. If the margin is 35 or more at the start of the 4th quarter or at any time during it, a running clock is used for the rest of the game.
3. Once it starts, it stays on even if the trailing team closes the gap below 35.
4. The clock keeps running through first downs, out of bounds, incomplete passes, touchbacks and penalty enforcement. It stops only for a score (including the try), a free kick after a fair catch, a charged timeout, a coach-referee conference, and officials' timeouts.

A 2025 California officials' clock-operator guide describes the trigger as "a 35+ point lead in the 2nd half." Whether the state rule moved from the 4th quarter to the 2nd half was not confirmed, so the prototype lets the operator pick either.

There is no NFHS or CIF rule that ends a tackle game early on score; a game is shortened only by weather, darkness or a forfeit, decided by the officials and the schools.

### Girls flag football

- **CIF state adoption (2025):** in the final 2:00 of the game, if the margin is 28 or more, the clock keeps running instead of stopping under the two-minute rules.
- **CIF Southern Section (2026-27):** if the margin is 27 or more in the 4th quarter, the clock runs and stops only for officials' and team timeouts. Not used in CIF-SS playoffs.
- **CCS:** not found.

The prototype's mercy setting is a margin plus when it starts (4th quarter, 2nd half, or final 2:00), with defaults of 35 from the 4th quarter for football and 28 in the final 2:00 for flag football.

## CIF/CCS differences

- **Tackle:** CIF adds the 35-point running clock above and sets the overtime procedure. No other CIF change to anything the bug shows was found. CCS bylaws for football were not readable online.
- **Flag:** California plays NFHS flag football rules (2026 book, per the CIF Southern Section Blue Book) with CIF state adoptions: field diagram #1 (80 by 40 yards), hash marks 23 feet apart, no kicking tee, no place kicks, no field goals, no goal posts, 5-minute halftime, no TV timeouts, 60-second two-minute timeout, the 28-point final-two-minutes running clock, and the overtime procedure above. Sections layer their own rules on top (CIF-SS uses a 27-point 4th-quarter mercy rule and its own overtime).

## Unconfirmed items

- **Read from rule-book knowledge, not re-read this session (nfhs.org blocked automated reads):** NFHS tackle quarter length (12 minutes), three timeouts per half of one minute, no carry-over, 15-minute halftime, scoring values, kick or run/pass tries from the 3, the defense being unable to score on a try, and the overtime "Kansas plan" from the 10.
- **CIF tackle running clock trigger:** 4th quarter (CIF 2011 adoption) or 2nd half (a 2025 California officials' guide). Default in the prototype: 4th quarter.
- **CIF/CCS tackle overtime details:** whether a 2-point try becomes mandatory in later overtimes, and whether regular-season JV and frosh games play overtime. The prototype offers overtime for any tie and an optional "2-point try required from overtime N."
- **CCS halftime length for football:** NFHS says 15; the California officials' guide uses 17:00 for varsity.
- **CCS girls flag football adoptions:** mercy rule, overtime and whether CCS follows the CIF state list or its own. Not found.
- **CIF state flag football adoptions for 2026-27:** the 2025 list is the newest found. Whether CIF kept two timeouts per half or took the NFHS 2026-27 three is not confirmed; the CIF-SS Blue Book says the 2026 NFHS book applies, so the prototype defaults to three.
- **Flag play clock length** (25 or 40/25).
- **Flag zone line-to-gain from the 14:** the next zone line ahead of the 14 is the 20, per the CIAC summary ("typical line-to-gain"). The prototype computes it that way.

## What the scorebug must show

- [ ] Both team names (short codes in B, full names in C), logos and scores; Branham always home.
- [ ] Quarter (1ST to 4TH QTR), the game clock counting down, HALFTIME and FINAL in place of the clock, OT/2OT in overtime with no clock.
- [ ] Down and distance as the hero: "3RD & 4," "1ST & GOAL," and in flag football the distance to the zone line.
- [ ] Ball on: "BALL ON WG 35," "MIDFIELD" at the middle of the field.
- [ ] Possession: a drawn football beside the team with the ball.
- [ ] Timeouts left in the current half, three bars per team; reset at halftime; one per overtime period.
- [ ] Special downs instead of down and distance: KICKOFF, PAT or 2-PT TRY (football), 1-PT or 2-PT TRY (flag), FREE KICK after a safety.
- [ ] FLAG in yellow while a flag is down; the penalty call in the strip, then declined or offsetting.
- [ ] TIMEOUT tinted for the team that called it, with timeouts left in the strip; the two-minute timeout in flag football.
- [ ] Moments: TOUCHDOWN (callout), FIELD GOAL (callout, football only), SAFETY (callout), try good or no good, turnover, turnover on downs, first down.
- [ ] RUNNING CLOCK under the game clock whenever the mercy rule is in effect, and a strip the moment it starts.
- [ ] FINAL with the winner in the strip.
- [ ] Not shown: the play clock (see Clock).
