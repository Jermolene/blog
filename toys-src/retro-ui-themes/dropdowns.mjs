// Save pictures in out/ of the main dropdowns of each look in the
// demonstration wiki, to be checked by eye. Name looks to do only those

import {chromium} from "playwright";
import {mkdirSync} from "node:fs";

const here = new URL("./", import.meta.url),
	out = new URL("out/", here).pathname,
	names = process.argv.length > 2 ? process.argv.slice(2) : ["lacquer", "onebit", "bevel"];
mkdirSync(out, {recursive: true});

const shots = {
	more: {open: [".tc-tiddler-controls button[title='More actions']"]},
	tag: {open: [".tc-tags-wrapper .tc-tag-label"]},
	tagcolour: {story: "$:/TagManager", open: [".tc-tag-manager-table .tc-drop-down-wrapper >> nth=0 >> button"]},
	tagicon: {story: "$:/TagManager", open: [".tc-tag-manager-table .tc-drop-down-wrapper >> nth=1 >> button"]},
	link: {edit: true, open: [".tc-editor-toolbar button[title^='Create wikitext link']"]},
	picture: {edit: true, open: [".tc-editor-toolbar button[title^='Insert picture']"]},
	stamp: {edit: true, open: [".tc-editor-toolbar .tc-editortoolbar-stamp-button"]},
	tagpicker: {edit: true, open: [".tc-edit-add-tag-ui button"]},
	type: {edit: true, open: [".tc-type-selector button"]}
};

const browser = await chromium.launch({ignoreDefaultArgs: ["--hide-scrollbars"]});
await Promise.all(names.map(async name => {
	const page = await browser.newPage({viewport: {width: 1200, height: 800}});
	page.setDefaultTimeout(1500);
	page.on("pageerror", e => console.log(name, e.message));
	for(const [shot, {story = "Welcome", edit, open}] of Object.entries(shots)) {
		await page.goto(new URL("wiki/output/index.html", here).href);
		await page.evaluate(({name, story, edit}) => {
			$tw.wiki.setText("$:/config/plugins/jermolene/lacquer/wiki", "text", null, name === "lacquer" ? "yes" : "no");
			$tw.wiki.setText("$:/theme", "text", null, name === "lacquer" ? "$:/themes/tiddlywiki/vanilla" : "$:/themes/jermolene/" + name);
			if(edit) {
				story = "Draft of 'Welcome'";
				$tw.wiki.addTiddler({title: story, "draft.of": "Welcome", "draft.title": "Welcome", tags: "Demo", text: "Hello"});
			}
			$tw.wiki.addTiddler({title: "$:/StoryList", list: [story]});
		}, {name, story, edit});
		await page.waitForTimeout(300);
		try {
			for(const selector of open) {
				await page.waitForTimeout(150);
				await page.locator(selector).first().click();
			}
		} catch(e) {
			console.log(name, shot, e.message.split("\n")[0]);
		}
		await page.waitForTimeout(400);
		await page.screenshot({path: `${out}${name}-dd-${shot}.png`});
	}
	await page.close();
}));
await browser.close();
