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

// the backup app runs as a single executable, which takes one CommonJS file
const appBundle = (input, file) => ({
	input,
	output: { file, format: "cjs", sourcemap: false, inlineDynamicImports: true },
	external: [/^node:/],
	plugins: [nodeResolve({ preferBuiltins: true, exportConditions: ["node"] }), commonjs(), ts()],
});

const browserBundle = (input, file, extra = []) => ({
	input,
	output: { file, format: "iife", sourcemap: false },
	plugins: [nodeResolve({ browser: true }), commonjs(), ts(), ...extra],
});

// stylesheets the bug, the dock and the setup page share; a sport branch adds no file here
const STYLES = ["bug", "soccer", "volleyball", "baseball", "football"];

// each sport's photo; a missing one fails the build
const STILLS = { "gym-palo-alto": "gym", "soccer-field": "soccer-field", "branham-football": "football", "branham-flag-football": "flag-football", "branham-baseball": "baseball", "branham-softball": "softball", "branham-volleyball": "volleyball" };

// the setup page previews the real bug: same stylesheets and fonts, served from site/ (no CDN), plus its sample images
export function copySiteAssets(stills = "mockups/backgrounds", out = "site/js") {
	for (const name of STYLES) cpSync(`${SD}/static/${name}.css`, `${out}/${name}.css`);
	cpSync(`${SD}/static/fonts`, `${out}/fonts`, { recursive: true });
	cpSync(`${SD}/static/default/logos/home.png`, `${out}/branham.png`);
	for (const [from, to] of Object.entries(STILLS)) cpSync(`${stills}/${from}.webp`, `${out}/${to}.webp`);
}

const siteAssets = () => ({ name: "copy-site-assets", writeBundle: () => copySiteAssets() });

const entries = [
	nodeBundle("scripts/dev-hub.ts", "dist/dev-hub.js"),
	nodeBundle("src/plugin/plugin.ts", `${SD}/bin/plugin.js`),
	appBundle("src/standalone/main.ts", "dist/standalone/app.cjs"),
	browserBundle("src/web/bug-page.ts", `${SD}/static/js/bug.js`),
	browserBundle("src/web/control-page.ts", `${SD}/static/js/control.js`),
	browserBundle("src/setup/setup-page.ts", "site/js/setup.js", [siteAssets()]),
];

export default entries.filter((e) => existsSync(e.input));
