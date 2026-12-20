# Branham Scorebug

A basketball scorebug for OBS, run from a Stream Deck. A Stream Deck plugin hosts a local hub at `http://127.0.0.1:41530`. The hub serves the on-air bug at `/bug` (an OBS Browser Source) and the control panel at `/control` (an OBS Custom Browser Dock). A static setup page, published with GitHub Pages, makes a game pack zip for each game. The operator unzips it into `Documents/Branham Scorebug Game`.

The operator's guide is `site/guide.html` and the game-day list is `site/checklist.html`.

## Requirements

- Node 24 and npm
- Stream Deck app 7.1 or newer
- OBS Studio 31 or newer (for running the plugin, not for building it)

## Build and test

```
npm ci
npm test
npm run build
```

`npm run build` bundles the plugin into `com.branham.scorebug.sdPlugin/bin` and `static/js`, and the setup page into `site/js`. These folders are build output and are not committed.

## Run the hub without Stream Deck

```
npm run dev:hub
```

This builds, then starts the hub on port 41530 so you can open `/bug` and `/control` in a browser.

## Link the plugin for development

```
npm run link
```

Run this from PowerShell on Windows. Git Bash creates a POSIX symlink that Stream Deck cannot follow, and the plugin crash-loops. Then check the manifest:

```
npm run validate
```

## Package the plugin

```
npm run pack
```

This writes `dist/com.branham.scorebug.streamDeckPlugin`.

## Cut a release

1. Run `npm ci`, `npm test`, `npm run build` and `npm run pack`.
2. Tag the commit, for example `git tag v1.0.0`, and push the tag.
3. On GitHub, create a release from the tag and attach `dist/com.branham.scorebug.streamDeckPlugin`.

The setup page and guide link to `releases/latest/download/com.branham.scorebug.streamDeckPlugin`. Set the repository owner and name once in `site/release.js`. Until both are set, the pages show "Download link coming soon".

## GitHub Pages

`.github/workflows/pages.yml` runs on every push to `main` and on manual dispatch. It runs `npm ci` and `npm run build`, then publishes the `site` folder. In the repository settings, set Pages > Source to GitHub Actions.

Creating the GitHub repository, pushing, and publishing the first release are done by the project owner.
