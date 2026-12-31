// Render stills of Scratching Post without a browser window.
//
//   node tools/snap.mjs                        every beast, mid-scratch -> shots/zoo-*.png
//   node tools/snap.mjs giraffe hug recline    one beast, chosen actions -> shots/giraffe-*.png
//
// Uses the page's #test hook (window.T), which lets the simulation be stepped
// in fixed ticks, then soaks it for 5 simulated minutes, failing on a NaN

import {chromium} from "playwright";
import {mkdirSync} from "node:fs";

const page = new URL("../../../static-assets/toys/scratching-post/index.html", import.meta.url),
	out = new URL("../shots/", import.meta.url).pathname,
	[beast, ...actions] = process.argv.slice(2);
mkdirSync(out, {recursive: true});

const browser = await chromium.launch(),
	tab = await browser.newPage({viewport: {width: 390, height: 740}});
let failed = false;
tab.on("pageerror", e => { failed = true; console.log("PAGE ERROR", e.message); });
await tab.goto(page.href + "#test");
await tab.waitForTimeout(400);
await tab.evaluate(() => T.setPause(true));
const jobs = beast ?
	(actions.length ? actions : ["rub", "big", "bliss", "hug", "recline", "sit"]).map(a => [beast, a]) :
	(await tab.evaluate(() => T.NAMES)).map(n => [n, "rub"]);
for(const [name, action] of jobs) {
	await tab.evaluate(([n, a]) => { T.pick(n); T.go("stare"); T.step(50); T.go(a); T.step(55); T.draw(); }, [name, action]);
	await tab.screenshot({path: `${out}${beast ? `${name}-${action}` : `zoo-${name}`}.png`, clip: {x: 20, y: 170, width: 365, height: 480}});
}
const result = await tab.evaluate(() => {
	for(let i = 0; i < 60 * 300; i++) {
		T.advance(1 / 60);
		const b = T.bear;
		if(!isFinite(b.hd[0] + b.hand[0][0] + b.tail[7][1] + T.pal.hd[0])) return "NaN during " + b.act;
	}
	return "soak ok";
});
console.log(jobs.length, "stills;", result);
await browser.close();
process.exit(failed || result !== "soak ok" ? 1 : 0);
