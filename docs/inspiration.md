# Scorebug inspiration

References gathered for the Branham broadcast scorebug, with what each one suggests for our designs.

## Collections and articles

- [Behance scorebug search](https://www.behance.net/search/projects/scorebug?locale=en_US): a broad gallery of broadcast packages.
  - [Pablo Villavicencio, Basketball Scorebug Broadcast Graphics](https://www.behance.net/gallery/206021029/Basketball-Scorebug-Broadcast-Graphics): a long bottom bar with logo, abbreviation and score per team on bold color blocks, timeout dashes under each team, and a slim sponsor and season strip. This was the starting point for design A.
- [Staturdays, best score bugs in sports](https://staturdays.com/tag/best-score-bugs-in-sports/): grades real TV bugs. Its rules:
  - Keep the bug in a corner or flat on the bottom edge.
  - Show only the essentials.
  - Slide extra detail out only when it matters.
  - Make the game clock the dominant clock.
  - A little transparency is fine.

## Dribbble shots

| Shot | Sport | What it does | Takeaway for us |
|---|---|---|---|
| [Beats, "Scorebug"](https://dribbble.com/shots/23130036-Scorebug) | Football | One wide bar: logo, abbreviation and score per team on team-color panels, with a black lower deck for quarter, clock, play clock and down and distance. A slanted, trapezoid outline. | Close to design C. A two-deck layout, with teams on top and game state below, is a good model for football's extra data. |
| [Chet Parmar, "Baseball Scorebug"](https://dribbble.com/shots/23927127-Baseball-Scorebug) | Baseball | A compact top-left box: two team rows with logo and runs, then the inning, count and a base diamond, with a strip below for the pitcher (pitch count) and batter (today's line). | The model for our baseball corner box (design B). The pitcher/batter strip is like our BONUS strip. |
| [Yanier Figueras, "Scorebug"](https://dribbble.com/shots/1056407-Scorebug) | Baseball | Stacked team rows with a white score cell, outs and count beside them, a large base diamond, and a lower strip with network, pitch speed and inning. | The base diamond can be the largest element. A bottom strip for one changing stat (pitch speed) fits our slide-out strip. |
| [Mike Dawson, "ESPN NBA Scorebug"](https://dribbble.com/shots/5405173-ESPN-NBA-Scorebug) | Basketball | A full-width dark bar along the bottom: team abbreviation with record, white score cells, quarter, clock and shot clock, a game title, and a news ticker underneath. | A full-width bar suits a ticker. Small team records next to names. Too much for a one-person high school crew, but the ticker could be optional. |
| [Rachel Cole Cannon, "Score Bug (take 2)"](https://dribbble.com/shots/680336-Score-Bug-take-2) | Hockey | A short bar: scores on team-color end caps, abbreviations next to them, the clock in the middle, and a small period indicator (three cells, one lit) sitting on top of the clock. | The lit-cell period indicator is a clean way to show quarter or set without text. Could replace "3RD QTR" on design C. |
| [Yanier Figueras, "New Scorebug w/Sponsor"](https://dribbble.com/shots/1277344-New-Scorebug-w-Sponsor) | Basketball | A "Presented by [sponsor]" banner sitting on top of the score row, styled as an angled tab. | If Branham has a sponsor, a "presented by" tab can slide out above the bug the way our timeout banner does. |
| [Kevin Williams, "Scorebar"](https://dribbble.com/shots/2369017-Scorebar) | Soccer | A thin, flat bar centered on the bottom: abbreviations, white score boxes, a red clock cell and a "+4" stoppage-time cell. | The smallest footprint in the set. A good model for soccer, with an add-on cell for stoppage time. |

## Screenshots from the user

### NFL broadcast bug, timeout state

![Ravens vs. Steelers bug showing TIMEOUT in the center cell](inspiration/nfl-timeout-center-cell.png)

- **Layout:** a wide bar in three parts. Each team gets a full team-color panel with a large logo, a very large score, its record under the logo, and timeout dashes under the score. The center block holds the game state.
- **Center block:**
  - The top cell is an event label ("TIMEOUT") filled in the color of the team that called it.
  - The bottom row is period ("OT"), a thin divider, the game clock, and the play clock in a small red-outlined box.
- **Takeaways for us:**
  - Put the timeout and other event labels inside the center block, tinted for the team that called it, instead of a separate banner floating above. This fits design C's center block directly.
  - Records under the logos are a cheap, useful addition for high school broadcasts.
  - The secondary clock is boxed and much smaller than the game clock, which matches the Staturdays clock rule.

### NFL broadcast bug, note bar

![Ravens vs. Steelers bug with a NEXT SCORE WINS GAME note bar above it](inspiration/nfl-note-bar.png)

- **What happens:** when the crew adds a note, the logos shift out past the ends of the team panels, and a bar rises across the top of the whole bug. The bar's background animates from a team color into black, and it carries short helper text ("NEXT SCORE WINS GAME") above the scores.
- **Center block:** the center now shows down and distance on top and period, clock and play clock below. The note bar replaces the event cell from the timeout example.
- **Takeaway for us:** a persistent, operator-typed note ("NEXT SCORE WINS", "SENIOR NIGHT") that lives on the bug until it is cleared, separate from short-lived event labels like TIMEOUT.

## Patterns across the set

- **Team color carries identity:** a colored panel or end cap per team, with white or black score cells for contrast.
- **Two levels:** the score row is always on. A second strip below or above holds changing detail: count, pitcher, sponsor or ticker.
- **The clock gets the center or a dedicated dark cell.**
- **Sport-specific glyphs are the hero element:** a base diamond for baseball, down and distance for football, lit period cells for hockey.
