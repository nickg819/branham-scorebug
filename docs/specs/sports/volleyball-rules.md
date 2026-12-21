# Volleyball rules for the scorebug

Date: December 20, 2026
Covers: NFHS volleyball (2026-27 rules book), with California (CIF) and Central Coast Section (CCS) adoptions. Branham plays girls volleyball in the fall and boys volleyball in the spring, both in the Blossom Valley Athletic League (BVAL).
Prototype: `mockups/volleyball-prototype.html`

This is a reference for the scorebug and its operator, not a rule book. It covers only what the bug shows or what changes how the operator runs it. Girls and boys volleyball in California are played under the same NFHS rules and the same CIF scoring bylaw, so one bug serves both.

## Sources

- NFHS 2026-27 volleyball rules changes (two liberos, bench conduct, electronic devices, faster interval warning), as reported by TSSAA: https://tssaa.org/2026-nfhs-volleyball-rules-changes
- NFHS story on the 2026-27 libero changes: https://nfhs.org/stories/libero-rules-adjusted-in-high-school-volleyball
- NFHS, NCAA and USA Volleyball rules comparison, 2024 (NFHS timeout length, 18 substitutions, sanction cards, no court change in the deciding set, best 3 of 5, intermission): https://assets.nfhs.org/umbraco/media/7213070/2024_rulecomparison_ncaa-nfhs-usav.pdf
- NFHS 2025-26 volleyball rules poster (second-contact and libero penalty changes, textured ball from 2026-27): https://assets.nfhs.org/umbraco/media/7213814/2025-26-volleyball-rules-poster-11x17.pdf
- NFHS release on penalties for unnecessary delay: https://nfhs.org/resources/sports/volleyball-rules-changes-include-new-penalties-for-unnecessary-delays
- CIF State Bylaw 3200 (rally scoring for all Sections), printed in the CIF Southern Section 2026-27 Blue Book, Article 320: https://cifss.org/wp-content/uploads/2026/07/Volleyball-2026-27-Blue-Book.pdf
- CCS 2026 Boys Volleyball Bylaws, Section 5 (match formats that count for playoff selection) and Section 6 (rules): https://cifccs.org/sports/mvball/2025-26/volleyball_boys_bylaws_2026.pdf
- CCS 2026 Girls Volleyball Bylaws, Section 7 (rules and scoring), with CIF Bylaw 3000 reprinted: https://cifccs.org/sports/wvball/2026-27/volleyball_girls_bylaws_2026.pdf
- State adaptations that restate the NFHS timeout allowance (two per set): https://www.uiltexas.org/volleyball/manual/volleyball-regular-season and https://legacy.mshsl.org/sites/default/files/2023-08/Volleyball%202023-2024.pdf
- NFHS volleyball rules page (the rule book itself is sold, not posted): https://nfhs.org/sports/volleyball/rules

## Game structure

- A match is played in sets. Varsity matches are the best three of five sets (NFHS default; CIF Bylaw 3200B; CCS playoffs).
- NFHS lets a state association allow best two of three. CIF allows it below varsity, and the CCS boys bylaws accept 2-of-3 varsity matches played in tournaments.
- Sets 1 to 4 are played to 25 points. The fifth (deciding) set is played to 15 points.
- In a best-of-three match under CIF, the third (deciding) set is played to 15 (CIF Bylaw 3200C). NFHS's own text says all sets are to 25 when a state plays 2 of 3; CIF's bylaw overrides it in California.
- Six players a side. Teams rotate one position clockwise each time they win the serve back (a side out).
- A pre-match coin toss decides serve or receive. Serving first alternates for sets 2 to 4. Before the deciding set there is a second coin toss, called by the home captain, for serve or receive or playing area.
- Teams change ends between sets. NFHS teams do **not** change ends in the middle of the deciding set (unlike college and club volleyball).
- Interval between sets: 3 minutes. The second referee's warning whistle moved to 2:30 in 2026-27.
- Optional intermission between sets 2 and 3 (between sets 1 and 2 in a 2-of-3 match), for promotional or recognition events only, no longer than 5 minutes; the warning comes at 4:30.

## Clock

- There is no game clock. Sets end on points, not time.
- The only timed pieces are the 60-second timeout, the 3-minute interval between sets, the optional 5-minute intermission, and the pre-match warm-up. None of them is shown on a typical scoreboard, but a timeout or interval countdown is useful on air.
- A server has 5 seconds after the referee's whistle to serve. That is not shown.

## Scoring

- Rally scoring: every rally ends in a point for one team, whichever team served.
- The team that wins the rally serves next. When the receiving team wins the rally, it scores, wins the serve (a side out) and rotates.
- A set is won by the first team to reach 25 (15 in the deciding set) with a lead of at least two points. If neither team leads by two, play continues until one does. There is no cap: CCS states "no cap" for both 25-point sets and the 15-point fifth set.
- Points also come from penalties: a red card (penalty), a disqualification, an unnecessary-delay penalty, illegal alignment and some libero errors award a point and the serve to the opponent.
- Points scored during a term of service by a wrong server or an illegal substitute are canceled if discovered before the opponent serves. The operator needs a reliable way to take points back.
- The match is won by the first team to win three sets (two in a best-of-three).

## Overtime and tiebreaks

- No overtime. The deciding set to 15 is the tiebreak.
- Within any set, win-by-two is the only extension and has no limit under NFHS and CCS.
- Point caps (for example 27 in a 25-point set, 17 in the deciding set) exist in some state adaptations and in tournaments, but not in CIF/CCS varsity play. The prototype keeps a cap setting, off by default.

## Timeouts

- Two timeouts per team per set, 60 seconds each. Unused timeouts do not carry over to the next set.
- The warning whistle blows 15 seconds before the end of the timeout. A timeout may end early if both teams are ready.
- A third timeout request in a set is an unnecessary delay (a sanction), not a timeout.
- An injury timeout of up to three minutes may be granted when an injured player cannot be replaced; it is not charged as a team timeout.
- Substitutions: 18 team substitutions per set. The scorer tells the second referee as the 15th to 18th are used. A libero replacement is not a substitution. In 2026-27 a team may designate two liberos per set, one on the court at a time.

## Penalties and cards shown on air

NFHS uses cards for sanctions. Broadcasters show them because a penalty puts a point on the board.

| Sanction | Card | Effect on the score |
|---|---|---|
| Unsporting conduct, warning | Yellow card in one hand | None. One per team member. |
| Unsporting conduct, penalty | Red card in one hand | Point and serve to the opponent |
| Disqualification | Red and yellow cards in separate hands | Point and serve to the opponent; the person leaves for the match |
| Unnecessary delay, first | Yellow card (delay warning) | None |
| Unnecessary delay, again | Red card (delay penalty) | Point and serve to the opponent |

- Conduct sanctions last for the match. Unnecessary-delay sanctions count within the set (2024 comparison chart).
- Coaches and bench members can be carded too; the point still goes to the opponent.
- New in 2026-27: bench players who come onto the court during play are an illegal alignment (point to the opponent), and props in bench celebrations are an unsporting conduct violation.

## Game-ending rules

- The match ends when one team wins three sets (two in a best-of-three). Remaining sets are not played.
- There is no mercy rule and no time limit.
- A team that cannot field six players, or does not return after an injury timeout with no legal substitute, defaults the set or the match. That is rare and the operator would show it as a note.

## CIF/CCS differences

- CIF Bylaw 3200 requires rally scoring in all varsity and sub-varsity contests in every Section: sets to 25 and the deciding set to 15.
- CCS boys bylaws (Section 6A) and girls bylaws (Section 7) both name the current NFHS rules, so **boys volleyball uses NFHS rules in CCS**, not USA Volleyball or NCAA rules. Boys and girls differ in net height and the optional textured ball, neither of which the bug shows.
- CCS playoffs: best three of five, rally scoring to 25 with no cap, fifth set to 15 with no cap. The boys bylaws add that the "let serve" and timeout rules are used.
- CCS boys playoff selection counts only matches played as 2-of-3 (tournaments only) or 3-of-5 (dual matches or tournaments), rally scored to 25 with the deciding set to 15, with no cap. So regular-season varsity dual matches are best of five.
- The CCS coin toss is held at least 15 minutes before the first set and again before the deciding set; the visiting captain calls it. NFHS has the home captain call the deciding-set toss. The bug only needs to know who serves first.
- CIF JV matches: best two of three, third set to 15 (CIF Bylaw 3200C and the Southern Section's Bylaw 3214; CCS was not checked for JV).

## Unconfirmed items

- The exact NFHS rule numbers for two timeouts per set and the win-by-two rule. The rule book is sold, not posted; these come from the NFHS comparison chart and state adaptations that restate NFHS.
- Whether BVAL plays any varsity league matches best of three. The CCS bylaws and the BVAL schedule (JV then varsity) point to best of five, but no BVAL volleyball bylaw was found.
- Whether CIF adopted the optional textured ball for 2026-27. It does not affect the bug.
- Whether NFHS's unnecessary-delay escalation resets each set or runs for the match; the 2024 comparison chart says delay sanctions apply to the set. The prototype lets the operator pick warning or penalty, so it does not depend on this.
- CCS JV format. The prototype's rules panel covers best of three with a 15-point third set.

## What the scorebug must show

- [ ] Both teams' current set score, large, with the home team (Branham) always in the home slot
- [ ] Sets won by each team
- [ ] Set number, and the match format (best of 5 or best of 3) somewhere the operator can set it
- [ ] Which team is serving, moving automatically with each rally (rally scoring)
- [ ] Set point and match point, worked out from the score, target, win-by-two and any cap
- [ ] Timeouts left per team in the current set (two pips, reset every set), with a TIMEOUT moment and a 60-second countdown
- [ ] A set-won moment and a match-won moment, then the set scores so far
- [ ] Scores of completed sets (between sets and at the end of the match)
- [ ] The interval between sets (3:00, or 5:00 for the intermission) as an optional countdown
- [ ] Card events: yellow (warning), red (penalty, point to the opponent), red and yellow (disqualification, point to the opponent), and delay warning and penalty
- [ ] Late substitution count per set (from the 15th of 18), as a short strip
- [ ] Optional calls for an ace, kill or block, as a short strip that also scores the point
- [ ] Editable rules: best of 5 or 3, points per set, deciding set points, win by two, cap, timeouts per set, timeout length, interval length, substitutions per set

## Decisions

- December 20, 2026: the user confirmed varsity matches are best of 5 and JV matches are best of 3. Both deciding sets go to 15. The game setup page should offer a Varsity/JV level that sets the match format, with the format still editable.
