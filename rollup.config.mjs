import { existsSync } from "node:fs";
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

const browserBundle = (input, file) => ({
	input,
	output: { file, format: "iife", sourcemap: false },
	plugins: [nodeResolve({ browser: true }), commonjs(), ts()],
});

const entries = [
	nodeBundle("scripts/dev-hub.ts", "dist/dev-hub.js"),
	nodeBundle("src/plugin/plugin.ts", `${SD}/bin/plugin.js`),
	browserBundle("src/web/bug-page.ts", `${SD}/static/js/bug.js`),
	browserBundle("src/web/control-page.ts", `${SD}/static/js/control.js`),
	browserBundle("src/setup/setup-page.ts", "site/js/setup.js"),
];

export default entries.filter((e) => existsSync(e.input));
