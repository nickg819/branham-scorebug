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

// the setup page previews the real bug: same bug.css and fonts, served from site/ (no CDN), plus its sample images
const copySiteAssets = () => ({
	name: "copy-site-assets",
	writeBundle() {
		const out = "site/js";
		cpSync(`${SD}/static/bug.css`, `${out}/bug.css`);
		cpSync(`${SD}/static/soccer.css`, `${out}/soccer.css`);
		cpSync(`${SD}/static/fonts`, `${out}/fonts`, { recursive: true });
		cpSync(`${SD}/static/default/logos/home.png`, `${out}/branham.png`);
		cpSync("mockups/backgrounds/gym-palo-alto.webp", `${out}/gym.webp`);
		cpSync("mockups/backgrounds/soccer-field.webp", `${out}/soccer-field.webp`);
	},
});

const entries = [
	nodeBundle("scripts/dev-hub.ts", "dist/dev-hub.js"),
	nodeBundle("src/plugin/plugin.ts", `${SD}/bin/plugin.js`),
	browserBundle("src/web/bug-page.ts", `${SD}/static/js/bug.js`),
	browserBundle("src/web/control-page.ts", `${SD}/static/js/control.js`),
	browserBundle("src/setup/setup-page.ts", "site/js/setup.js", [copySiteAssets()]),
];

export default entries.filter((e) => existsSync(e.input));
