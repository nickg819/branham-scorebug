# Branham scorebug: build design

Date: December 20, 2026
Status: approved by the user, December 20, 2026
Scope: everything up to, but not including, the Hudl Production Truck hand-off.

## Intent

Branham High School streams its home and away games. The broadcast operator needs a TV-style scorebug that they can run from a Stream Deck during the game, inside OBS, on a Mac. Each sport gets its own bug, with two designs to choose from. Basketball comes first. Before each game, the operator sets everything up in a web page (opponent, names, colors, logos, sport, design, rules), downloads one file, and unzips it into one folder on the Mac. No code, no file editing.

The scorebug will be sent into Hudl Production Truck as an overlay. That hand-off is a separate step and is not covered here, but nothing in this build may block it: the bug must render on a transparent background at 1920×1080 in a single OBS source that can be sent out over NDI later.

## Goals

- A working basketball scorebug in OBS, with designs B (compact corner box) and C (angled center plates) from the approved prototype (`mockups/basketball-prototype.html`), driven by the Stream Deck and by a control panel docked inside OBS.
- Stream Deck keys that both act (score, foul, timeout, clock, note) and show the live value on the key.
- All game setup happens in a browser, in one page: both teams' names, short names, colors and logos, plus sport, design and rules. It ends in a single download (a "game pack") that the operator unzips into one folder.
- Runs the same on Windows and macOS. It is built and tested on the Windows PC with OBS and a Stream Deck; the user then tests the package on their Mac.
- Works with no internet connection during a game.
- A shippable package: one Stream Deck plugin file, a setup guide for Mac, and a GitHub page where the operator downloads it.

## Non-goals

- The Production Truck hand-off (NDI out, overlay input in Production Truck). Separate step, tested on a Mac with Production Truck.
- Sports other than basketball. The structure must make adding them straightforward, but only basketball is built now.
- Reading the gym scoreboard automatically (Daktronics, ScoreBird, OCR). Everything is entered by the operator.
- Phone or tablet control, Bitfocus Companion, or obs-websocket control.
- The Elgato Marketplace. The plugin is installed by double-clicking the file.

## Anti-goals

These would make it a failure even if it technically works:

- Anything the operator has to set up from a terminal, or that macOS Gatekeeper blocks.
- The bug resetting, flashing or losing the score when OBS switches scenes or restarts mid-game.
- A score or foul press that misses or lands twice under pressure.
- Graphics that look different from the approved prototype, or animations that run at a different pace from it.

## Constraints

- Operator platform: macOS, OBS Studio 31 or newer, Stream Deck app 7.1 or newer. (My call: OBS 30 on the Mac renders with an older Chromium that lacks CSS the prototype uses, such as the `translate` property behind the note-bar logo slide. Requiring 31 avoids rewriting those animations; the setup guide tells the operator to update.)
- This PC: Windows 11, OBS Studio 31.1.1, Stream Deck app 8.0, Node 24.
- Stream Deck plugins run on Elgato's bundled Node runtime. The current SDK is `@elgato/streamdeck` 3.x, which needs Node 24 and Stream Deck 7.1 or newer. The plugin must contain no native (OS-specific) modules, so one file works on both systems.
- OBS renders browser sources with Chromium (CEF); the dock is a "Custom Browser Dock".
- The prototype loads Barlow Condensed from Google Fonts. The build must bundle the font files instead.
- Logos are the user's to supply. Branham and Willow Glen logos are already in `mockups/logos/`.

## Approaches considered

1. **The Stream Deck plugin is the hub (chosen).** The plugin keeps the game state and runs a small local web server on the operator's computer. It serves the bug page to OBS, the control panel to the OBS dock, and pushes every change to both pages and to the Stream Deck keys over a live connection. It also reads the logos folder. One install, no OBS password to set up, and the keys can show live values.
2. **OBS is the hub.** The game state lives in the bug page, and the Stream Deck sends commands through OBS's built-in remote control (obs-websocket). Live values on the keys would need a second channel back, the operator must set up the OBS remote-control password, and the logo folder still needs a separate reader.
3. **Off-the-shelf control (Companion or a generic OBS plugin).** No custom plugin to build, but the keys can't show live values and setup gets longer for the operator.

The user chose to build a custom Stream Deck plugin. Option 1 is my recommendation within that, because it is the only one that gives live keys, a readable logo folder and a one-file install.

## Design

### Pieces

| Piece | What it is | Who sees it |
|---|---|---|
| Hub | Runs inside the Stream Deck plugin. Holds the game state, saves it to disk, serves the pages, pushes updates. | Nobody directly |
| Bug page | `http://127.0.0.1:<port>/bug`, loaded in OBS as a Browser Source, 1920×1080, transparent. Shows design B or C. | Viewers |
| Control panel | `http://127.0.0.1:<port>/control`, loaded as an OBS Custom Browser Dock. The prototype's in-game panel. | Operator |
| Game setup page | A static web page on the project's GitHub Pages site. Builds the game pack. | Operator, before the game |
| Game pack | One zip per game: the game settings plus both teams' logos. Unzipped into `Documents/Branham Scorebug Game/`. | Operator |
| Stream Deck actions | Keys the operator places on their Stream Deck. | Operator |

The hub listens only on 127.0.0.1, so nothing on the network can reach it and macOS does not ask about incoming connections.

### Game state

One state object, owned by the hub: teams, scores, fouls, bonus mode, 60- and 30-second timeouts, period, clock, rules (NFHS defaults), active design, note, and whether the bug is showing. It is the prototype's state shape, moved to the hub.

- Every change goes through the hub. Pages and keys send actions (for example `score home +2`); the hub applies them and pushes the new state to everyone.
- **The game clock runs in the hub**, so every page and key shows the same time. Pages display it and tick between updates.
- **One-off animations** (a +3 callout, a foul message, a timeout) are sent as events beside the state change, so a page that reloads shows the right score without replaying old animations.
- **State is saved to disk** on every change and restored at startup, so the game survives OBS, Stream Deck or the computer restarting. The note bar is never restored as showing.

### Bug page

- Ported from the prototype with all its animations and timings unchanged: entrance and exit, score count-up, +1/+2 floats, +3 callout that hides the bug under it, BONUS tabs (auto, on, off), foul and timeout messages, the TIMEOUT cell, the note bar with its logo slide and 5-second hold, and the idle shine.
- Shows one design at a time; the operator switches between B and C from the control panel.
- Transparent background. No controls, no scrollbars, nothing visible outside the bug.
- Replays its entrance when OBS shows the source, using OBS's visibility event. It must not reset its data when a scene changes.

### Control panel

- The prototype's panel: clock and period, score, fouls, bonus, timeouts, double foul, note bar, rules, reset game.
- Added: show or hide the bug, and a "New game pack found" prompt (next section). Design B or C can still be switched here in case of a last-minute change.
- No team setup here; that all happens on the game setup page.
- Fits a narrow OBS dock (about 320 to 400px wide).

### Game setup page

All setup for a game happens in one web page, before the game (user's decision). It runs entirely in the browser: nothing the operator enters or uploads is sent to a server.

- **Teams:** for both Branham (home) and the opponent: full name, short name, primary color, dark color, accent color and logo. Branham's details come pre-filled.
- **Branham is always the home team** (user's decision), at home and away games alike. Home always sits on the right plate in design C and the bottom row in design B; the opponent always takes the left plate and top row. There is no home/away switch. This flips the prototype, which puts Branham on the left and top: every side-specific detail (plate slant, logo break-out, BONUS tab, note-bar sweep direction, +1/+2 floats) follows the slot, not the team.
- **Logos:** the operator picks a logo file (PNG, JPG, WebP or SVG). The page cleans it up on the spot and shows the result on a live preview of the bug, so they see exactly what goes on air. The original and the cleaned-up version sit side by side.
  - **Already transparent:** used as is, only trimmed of empty space and squared.
  - **Solid background (white or any one color):** the page reads the color around the edges and removes it, starting from the edges inward, so white or colored parts inside the logo (lettering, outlines) are kept. Edges are softened so no white fringe shows against the plate. JPG noise is tolerated. This is how the Branham and Willow Glen logos were prepared for the prototype.
  - **Busy background (a photo or gradient):** it can't be removed reliably, so the page says so and offers two choices: upload a different file, or keep the logo as a square badge with rounded corners.
  - **The operator can always override:** a "Remove background" switch turns the cleanup off (for a logo that is meant to sit in a colored square), and a strength slider handles stubborn backgrounds.
  - **Small or blurry files:** below about 200 pixels the page warns that the logo may look soft on air.
- **Colors:** the page suggests the opponent's colors from the logo, then the operator can change them.
  - **Primary:** the most common strong color in the logo, ignoring the removed background, white, black and grays. If the logo is black and white only, it falls back to a near-black.
  - **Dark:** the primary darkened, for the plate's shaded end and the note bar's gradient.
  - **Accent:** the logo's second most common distinct color (kept in the pack; since the user's December 20, 2026 decision it is never drawn as a line beside the team color, and timeout pips are white for every team), or white if there isn't one.
  - **Readability check:** scores and names are white on the team color, so if the primary is too light for white text (yellow, light blue), the page darkens it until white text reads clearly rather than switching to dark text.
  - **Clash check:** if the opponent's color is too close to Branham navy, the page warns and offers the logo's other colors, so viewers can tell the plates apart.
  - **Manual:** color pickers plus a row of swatches taken from the logo. The preview shows the plates, the note bar and the keys in the chosen colors.
- **Game:** sport (basketball for now), design (B or C), rules (NFHS defaults, adjustable for JV or tournament rules), and optionally the date and level for the file name.
- **Remembered opponents (my call):** the page keeps teams the operator has already set up in that browser, so a repeat opponent is one click. It is a convenience only; the game pack is the source of truth.
- **Short name (my call):** used only on the Stream Deck keys, where space is tight. The bug keeps the full name exactly as the prototype shows it.
- **Download:** one button produces the game pack, for example `Branham vs Willow Glen 2027-01-09.zip`.

### Game pack

- **One zip** holding a single folder, `Branham Scorebug Game/`, with `game.json` (teams, colors, sport, design, rules) and `logos/home.png` and `logos/away.png`.
- **Where it goes:** the operator unzips it and drags the folder into `Documents`, replacing last game's folder. The folder holds only the current game, so replacing it loses nothing. The setup guide shows this with screenshots, and the page repeats the one-line instruction next to the download button.
- **Loading it:** the hub watches `Documents/Branham Scorebug Game/`. When a new pack appears, the control panel shows "New game pack found: Branham vs Willow Glen. Load it?" Loading starts a fresh game (scores, fouls, timeouts and clock reset) with the pack's teams, logos and settings. Nothing changes until the operator confirms, so a pack dropped in mid-game cannot disrupt it.
- **Offline safety (my call):** on load, the hub copies the logos and settings into the plugin's own data folder and the bug only reads from there. The game never depends on the Documents folder, which on a Mac can be moved to iCloud by "Optimize Mac Storage". The setup guide covers the one-time "Stream Deck would like to access your Documents folder" prompt (click Allow).
- Long names shrink to fit, as in the prototype.

### Stream Deck actions

Each key is configured in the Stream Deck app (team, amount, and so on) and shows a live value where one exists.

| Action | Settings | Key shows |
|---|---|---|
| Score | team, +1/+2/+3/−1 | team's score |
| Foul | team, add or remove | team fouls, highlighted in the bonus |
| Timeout | team, 60 or 30 second | timeouts left of that kind |
| Clock start/stop | none | game clock, running or stopped |
| Next period | none | period |
| Show/hide bug | none | showing or hidden |
| Note | text, team color | the note text; pressing it saves and shows the note |
| Double foul | none | none |

Keys use the team's colors, so the operator can tell home from away at a glance. A key press works the same as the matching control-panel button. A key's "team" setting is Branham (home) or Opponent (away); since Branham is always home, the key layout never changes between games.

**Ready-made key layout (my call):** the package includes a Stream Deck profile for the 15-key Stream Deck MK.2, the model connected to the build PC, so keys can be tested exactly as shipped. The setup guide also explains placing keys by hand for any other model. If the operator's Mac uses a different model, a matching profile is a small follow-up.

### Package and distribution

- **One-time install: one plugin file** (`.streamDeckPlugin`). Double-clicking it installs it into the Stream Deck app on Windows or Mac. It carries the hub, the bug page, the control panel, the bundled fonts and a default Branham game, so it works before any game pack exists.
- **Every game: one game pack** from the game setup page (above).
- **Setup guide for Mac:** install the plugin, add the Browser Source and the Custom Browser Dock in OBS (with the source settings that must be off: "Shutdown source when not visible" and "Refresh browser when scene becomes active"), place the keys, then make and unzip the first game pack.
- **GitHub page:** the game setup page, the plugin download, the setup guide and a short "game day" checklist. The repository is the user's to create. **Public (my call):** the operator downloads without a GitHub account, so the repository and its GitHub Pages site are public. The plugin package ships only the Branham logo. The setup page also ships built-in presets for this season's home opponents (name, short name, colors and logo), approved by the user on December 20, 2026. Logos the operator adds himself are processed in his browser and go into his game pack; they never reach the repository or any server.

### Sports later

The hub, the control panel layout and the Stream Deck actions are built around a sport definition (its state fields, rules and actions) so a later sport adds a definition and two bug designs rather than a new system.

Soccer is the second sport. Its design is in `docs/specs/2026-12-21-soccer-design.md`.

## Testing

- On this PC: the bug in OBS 31 as a Browser Source, the panel as a Custom Browser Dock, the plugin installed in Stream Deck 8.0 and every key pressed on the real Stream Deck.
- Restart checks: restart OBS, then the Stream Deck app, then both, mid-game; the score, clock and fouls must come back.
- Scene change check: switch scenes away from and back to the bug; no reset, entrance replays.
- Game pack check: make a pack on the setup page, unzip it into `Documents`, load it from the panel, and confirm teams, colors and logos match the page's preview. Replace it with a second pack mid-game and confirm nothing changes until it is loaded.
- Then the user installs the same package on their Mac and runs the setup guide end to end, including making a game pack in Safari.

## Decided by the user

- Basketball first; two designs per sport (B and C).
- Custom Stream Deck plugin; it is the hub.
- Runs on Mac for the operator; built here on Windows; the user tests on their Mac.
- NFHS rules as defaults; no shot clock.
- Branham is always the home team: right plate (C), bottom row (B).
- Design B shows the bonus as a small gold box with a black "B" next to the team name, not a BONUS tab. Design C keeps its BONUS tabs.
- All game setup (logos, names, colors, settings) happens in a browser and ends in one download that is unzipped into one folder.
- All animation details and timings as approved in the prototype, including the 5-second note hold.

## Left to the builder

- Port number and what happens if it is taken.
- The live-update mechanism between hub and pages (WebSocket or server-sent events).
- How the key images are drawn.
- File layout inside the plugin, build tooling and the test setup.
