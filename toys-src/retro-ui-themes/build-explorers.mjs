// Write the explorer, the part of the settings that randomises them and explores
// variations, into each package from explorer.template.tid, so that each package
// works without the others. Run it after changing the template.

import {readFileSync, writeFileSync} from "node:fs";

const root = new URL("../../", import.meta.url);

const packages = [
	{name: "lacquer", class: "aqua", folder: "plugins/jermolene/lacquer", base: "$:/plugins/jermolene/lacquer", settings: "$:/config/plugins/jermolene/lacquer/"},
	{name: "onebit", class: "onebit", folder: "themes/jermolene/onebit", base: "$:/themes/jermolene/onebit", settings: "$:/themes/jermolene/onebit/settings/"},
	{name: "bevel", class: "bevel", folder: "themes/jermolene/bevel", base: "$:/themes/jermolene/bevel", settings: "$:/themes/jermolene/bevel/settings/"}
];

for(const file of ["explorer", "explorer-styles"]) {
	const template = readFileSync(new URL(`${file}.template.tid`, import.meta.url), "utf8");
	for(const p of packages) {
		const text = template
			.replaceAll("@BASE@", p.base)
			.replaceAll("@SETTINGS@", p.settings)
			.replaceAll("@NAME@", p.name)
			.replaceAll("@CLASS@", p.class);
		writeFileSync(new URL(`${p.folder}/${file}.tid`, root), text);
		console.log(`${p.folder}/${file}.tid`);
	}
}
