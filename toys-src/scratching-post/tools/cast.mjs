// The animals in the background: choosing one, adding and removing places, taking turns with the front one without
// losing anybody, and coming back after a reload.
//
//   node tools/cast.mjs [folder for screenshots]

import assert from "node:assert/strict";
import {chromium} from "playwright";

const page = new URL("../../../static-assets/toys/scratching-post/index.html", import.meta.url).href + "#test",
	shots = process.argv[2],
	browser = await chromium.launch(),
	errors = [];

async function open(width, height) {
	const tab = await browser.newPage({viewport: {width, height}});
	tab.on("pageerror", e => errors.push(e.message));
	await tab.goto(page);
	await tab.evaluate(() => T.setPause(true));
	return tab;
}
const shot = async (tab, name) => shots && (await tab.waitForTimeout(150), await tab.screenshot({path: `${shots}/${name}.png`})),
	far = tab => tab.evaluate(() => JSON.parse(localStorage.getItem("scratching-post-far"))),
	cast = tab => tab.evaluate(() => [T.bear.sp, ...T.pals.map(p => p.heir || p.sp)]);

async function narrow() {
	const tab = await open(390, 740);
	await shot(tab, "phone-closed");
	await tab.setViewportSize({width: 360, height: 640});
	await tab.evaluate(() => T.setPause(false));
	assert.ok(await tab.evaluate(() => document.querySelector("nav").scrollWidth <= innerWidth && [...document.querySelectorAll("nav button")].every(b => b.scrollWidth <= b.clientWidth)), "the buttons fit a small phone");
	await shot(tab, "phone-small");
	await tab.evaluate(() => T.setPause(true));
	await tab.setViewportSize({width: 390, height: 740});
	await tab.click("#bst");
	assert.equal(await tab.locator('#zoo [data-sp=""]').isVisible(), false, "the front place can't be anyone");
	await tab.click('#who [data-i="1"]');
	await tab.click('#zoo [data-sp="fox"]');
	assert.equal(await tab.evaluate(() => T.pals[0].sp), "fox");
	await tab.click("#who [data-add]");
	await tab.click('#zoo [data-sp="giraffe"]');
	await tab.click("#who [data-add]");
	await tab.click('#zoo [data-sp="hippo"]');
	assert.deepEqual(await far(tab), ["fox", "giraffe", "hippo"]);
	assert.equal(await tab.locator("#who [data-add]").count(), 0, "a phone has room for three behind");
	await shot(tab, "phone-tray");
	// Turns: the same four throughout, and everybody comes to the front
	const seen = await tab.evaluate(() => {
		const seen = [T.bear.sp];
		for(let i = 0; i < 60 * 60 * 6 && seen.length < 6; i++) {
			T.advance(1 / 60);
			if(![T.bear, ...T.pals].every(b => isFinite(b.hd[0] + b.tail[7][1]))) throw new Error("NaN");
			if(T.bear.sp !== seen.at(-1)) seen.push(T.bear.sp);
		}
		return seen;
	});
	assert.equal(new Set(seen).size, 4, "turns: " + seen);
	assert.equal(seen.length, 6, "turns: " + seen);
	await tab.evaluate(() => T.step(60 * 14));
	assert.deepEqual((await cast(tab)).sort(), ["bear", "fox", "giraffe", "hippo"]);
	// Changing the front one while they are changing over loses nobody else
	await tab.evaluate(() => { T.go("exit"); T.step(90); T.pick("mouse"); T.step(60 * 14); });
	assert.equal((await cast(tab)).length, 4);
	assert.equal((await cast(tab)).filter(n => n === "mouse").length, 1);
	const before = await cast(tab);
	await tab.reload();
	assert.deepEqual(await cast(tab), before, "after a reload");
	// Remove, and back to anyone; then tap one in the wood
	await tab.evaluate(() => T.setPause(true));
	await tab.click("#bst");
	await tab.click('#who [data-i="3"]');
	await tab.click("#who [data-del]");
	await tab.click('#who [data-i="2"]');
	await tab.click('#zoo [data-sp=""]');
	assert.deepEqual(await far(tab), [before[1], null]);
	await tab.click('#who [data-i="2"]');
	await tab.click("#who [data-del]");
	assert.equal(await tab.locator("#who [data-del]").count(), 0, "one always stays behind");
	await tab.click("#bst");
	const [x, y] = await tab.evaluate(() => { const c = document.getElementById("c"), s = Math.min(innerWidth / 330, (innerHeight - document.getElementById("ui").offsetHeight) / 400), av = innerHeight - document.getElementById("ui").offsetHeight; return [innerWidth / 2 - 34 * s + (112 + 14) * s, av - Math.min(av * .2, 90 * s) - (58 + 30) * s]; });
	await tab.mouse.click(x, y);
	assert.equal(await tab.locator("#beasts").isVisible(), true, "a tap opens the tray");
	assert.equal(await tab.getAttribute('#who [data-i="1"]', "aria-pressed"), "true");
}

async function wide() {
	const tab = await open(1280, 800);
	await tab.click("#bst");
	for(const name of ["cat", "panda", "camel", "turtle"]) {
		await tab.click("#who [data-add]");
		await tab.click(`#zoo [data-sp="${name}"]`);
	}
	assert.equal(await tab.locator("#who [data-add]").count(), 0);
	await tab.click("#bst");
	await tab.evaluate(() => T.step(60));
	await shot(tab, "wide");
	const ms = await tab.evaluate(() => { const t = performance.now(); for(let i = 0; i < 120; i++) { T.advance(1 / 60); T.draw(); } return (performance.now() - t) / 120; });
	console.log("six animals:", ms.toFixed(1), "ms a frame");
	// Turned to portrait: three stay, and all five are back afterwards
	await tab.setViewportSize({width: 390, height: 740});
	await tab.waitForFunction(() => T.shown().length === 3, null, {timeout: 5000});
	await tab.setViewportSize({width: 1280, height: 800});
	await tab.waitForFunction(() => T.shown().length === 5, null, {timeout: 5000});
}

try {
	await Promise.all([narrow(), wide()]);
	assert.deepEqual(errors, []);
	console.log("cast ok");
} finally {
	await browser.close();
}
