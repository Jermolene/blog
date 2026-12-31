// Drive the settings and explorer of each look in the demonstration wiki
// (build it first with build-wiki.sh), and save pictures in out/

import {chromium} from "playwright";
import {mkdirSync} from "node:fs";
import assert from "node:assert";

const here = new URL("./", import.meta.url),
	out = new URL("out/", here).pathname;
mkdirSync(out, {recursive: true});

const looks = {
	lacquer: {theme: "$:/themes/tiddlywiki/vanilla", base: "$:/plugins/jermolene/lacquer", settings: "$:/config/plugins/jermolene/lacquer/"},
	onebit: {theme: "$:/themes/jermolene/onebit", base: "$:/themes/jermolene/onebit", settings: "$:/themes/jermolene/onebit/settings/"},
	bevel: {theme: "$:/themes/jermolene/bevel", base: "$:/themes/jermolene/bevel", settings: "$:/themes/jermolene/bevel/settings/"}
};

// TiddlyWiki refreshes in the next tick after a change, and the page is drawn after that
const settled = page => page.evaluate(() => new Promise(resolve => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(resolve)), 30)));

const browser = await chromium.launch({ignoreDefaultArgs: ["--hide-scrollbars"]});
await Promise.all(Object.entries(looks).map(async ([name, look]) => {
	const page = await browser.newPage({viewport: {width: 1400, height: 1000}}),
		errors = [];
	page.on("pageerror", e => errors.push(e.message));
	await page.goto(new URL("wiki/output/index.html", here).href);
	await page.evaluate(({name, look}) => {
		$tw.wiki.setText("$:/config/plugins/jermolene/lacquer/wiki", "text", null, name === "lacquer" ? "yes" : "no");
		$tw.wiki.setText("$:/theme", "text", null, look.theme);
	}, {name, look});
	await page.waitForTimeout(300);
	await page.screenshot({path: `${out}${name}-wiki.png`});
	await page.evaluate(look => {
		$tw.wiki.addTiddler({title: "$:/StoryList", list: [`${look.base}/settings`]});
	}, look);
	await settled(page);
	const params = await page.evaluate(look => {
			const data = $tw.wiki.getTiddlerData(`${look.base}/parameters`);
			return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.split(" ")]));
		}, look),
		read = () => page.evaluate(({look, keys}) => Object.fromEntries(keys.map(k => [k, $tw.wiki.getTiddlerText(look.settings + k)])), {look, keys: Object.keys(params)}),
		neighbours = () => page.evaluate(({name, keys}) => [1, 2, 3, 4, 6, 7, 8, 9].map(i => {
			const t = $tw.wiki.getTiddler(`$:/temp/jermolene/${name}/explore/${i}`);
			return Object.fromEntries(keys.map(k => [k, t && t.fields[k]]));
		}), {name, keys: Object.keys(params)}),
		click = async text => {
			await page.locator(".jx-explorer").getByRole("button", {name: text, exact: true}).click();
			await settled(page);
		},
		check = (set, label) => {
			for(const [k, [min, max, step, kind]] of Object.entries(params)) {
				const v = set[k];
				if(kind === "colour") assert.match(v || "", /^#[0-9a-f]{6}$/, `${name} ${label} ${k}`);
				else {
					assert(v !== undefined && v !== "" && +v >= +min && +v <= +max, `${name} ${label} ${k}=${v}`);
					assert(Math.abs(v / step - Math.round(v / step)) < 1e-6, `${name} ${label} ${k}=${v} is off its step`);
				}
			}
		},
		defaults = await read();
	check(defaults, "defaults");

	await click("Explore 8 ways");
	const first = await neighbours();
	first.forEach((n, i) => check(n, `neighbour ${i}`));
	assert(new Set(first.map(n => JSON.stringify(n))).size === 8, `${name}: neighbours differ`);
	await page.locator(".jx-explorer").screenshot({path: `${out}${name}-explore.png`});
	const columns = await page.evaluate(name => [1, 5].map(i => getComputedStyle(document.querySelector(`.jx-${name}-${i}`)).getPropertyValue(name === "lacquer" ? "--h" : name === "onebit" ? "--ob-ink" : "--gap")), name);
	console.log(name, "cell 1 and 5 variables", columns);

	await click("Choose neighbour 3");
	assert.deepEqual(await read(), first[2], `${name}: choosing applies the neighbour`);
	assert.notDeepEqual(await neighbours(), first, `${name}: choosing breeds`);
	await click("Undo");
	assert.deepEqual(await read(), defaults, `${name}: undo`);

	// Lock every group but the first
	const groups = [...new Set(Object.values(params).map(p => p[4]).filter(Boolean))];
	for(const g of groups.slice(1)) await page.evaluate(({name, g}) => $tw.wiki.setText(`$:/state/jermolene/${name}/lock/${g}`, "text", null, "yes"), {name, g});
	await click("New neighbours");
	for(const n of await neighbours()) for(const [k, p] of Object.entries(params)) if(p[4] !== groups[0]) assert.equal(n[k], defaults[k], `${name}: ${k} is locked`);
	for(const g of groups.slice(1)) await page.evaluate(({name, g}) => $tw.wiki.deleteTiddler(`$:/state/jermolene/${name}/lock/${g}`), {name, g});

	const spread = Object.fromEntries(Object.keys(params).map(k => [k, new Set()]));
	for(let i = 0; i < 12; i++) {
		await click("Randomise");
		const now = await read();
		check(now, "random");
		for(const k in now) spread[k].add(now[k]);
		if(i === 0) await page.screenshot({path: `${out}${name}-random.png`});
	}
	console.log(name, "values seen in 12 randomises", Object.fromEntries(Object.entries(spread).map(([k, v]) => [k, v.size])));
	for(const [k, p] of Object.entries(params)) assert(p[3] === "fixed" ? spread[k].size === 1 : spread[k].size > 1, `${name}: ${k} varies`);

	await click("Reset");
	assert.deepEqual(await read(), defaults, `${name}: reset`);
	await click("Undo");
	assert.notDeepEqual(await read(), defaults, `${name}: undo reset`);
	await click("Reset");
	await click("Current settings: finish exploring");
	assert.equal(await page.locator(".jx-grid").count(), 0, `${name}: leaves explore`);
	assert.deepEqual(errors, [], name);
	console.log(name, "ok");
	await page.close();
}));
await browser.close();
