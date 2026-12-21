import { cpSync, existsSync } from "node:fs";
import commonjs from "@rollup/plugin-commonjs";
import nodeResolve from "@rollup/plugin-node-resolve";
import typescript from "@rollup/plugin-typescript";

const SD = "com.branham.scorebug.sdPlugin";
const ts = () => typescript({ tsconfig: "./tsconfig.json", noEmit: false, declaration: false, sourceMap: false });

const emitModulePackage = () => ({
	name: "emit-module-package",
	generateBundle() {
		this.emitFile({ type: "asset", fileName: "package.json", source: '{ "type": "module" }\n' });
	},
});

const nodeBundle = (input, file) => ({
	input,
	output: { file, format: "esm", sourcemap: false },
	external: [/^node:/],
	plugins: [nodeResolve({ preferBuiltins: true, exportConditions: ["node"] }), commonjs(), ts(), emitModulePackage()],
});

const browserBundle = (input, file, extra = []) => ({
	input,
	output: { file, format: "iife", sourcemap: false },
	plugins: [nodeResolve({ browser: true }), commonjs(), ts(), ...extra],
});

// stylesheets the bug, the dock and the setup page share; a sport branch adds no file here
const STYLES = ["bug", "soccer", "volleyball", "baseball", "football"];

// stills tracked in git: a missing one fails the build
const TRACKED_STILLS = { "gym-palo-alto": "gym", "soccer-field": "soccer-field", "branham-football": "football", "branham-flag-football": "flag-football", "branham-baseball": "baseball", "branham-volleyball": "volleyball" };

// game stills kept out of git: copied only when present, and setup.css draws a field when they are not
const OPTIONAL_STILLS = ["softball"];

// the setup page previews the real bug: same stylesheets and fonts, served from site/ (no CDN), plus its sample images
export function copySiteAssets(stills = "mockups/backgrounds", out = "site/js") {
	for (const name of STYLES) cpSync(`${SD}/static/${name}.css`, `${out}/${name}.css`);
	cpSync(`${SD}/static/fonts`, `${out}/fonts`, { recursive: true });
	cpSync(`${SD}/static/default/logos/home.png`, `${out}/branham.png`);
	for (const [from, to] of Object.entries(TRACKED_STILLS)) cpSync(`${stills}/${from}.webp`, `${out}/${to}.webp`);
	for (const name of OPTIONAL_STILLS) {
		if (existsSync(`${stills}/${name}.webp`)) cpSync(`${stills}/${name}.webp`, `${out}/${name}.webp`);
	}
}

const siteAssets = () => ({ name: "copy-site-assets", writeBundle: () => copySiteAssets() });

const entries = [
	nodeBundle("scripts/dev-hub.ts", "dist/dev-hub.js"),
	nodeBundle("src/plugin/plugin.ts", `${SD}/bin/plugin.js`),
	browserBundle("src/web/bug-page.ts", `${SD}/static/js/bug.js`),
	browserBundle("src/web/control-page.ts", `${SD}/static/js/control.js`),
	browserBundle("src/setup/setup-page.ts", "site/js/setup.js", [siteAssets()]),
];

export default entries.filter((e) => existsSync(e.input));
