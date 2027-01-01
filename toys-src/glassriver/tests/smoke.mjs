// Headless smoke test for the Glass River demo build.
// Run from toys-src/glassriver after building the demo wiki (see CLAUDE.md): node tests/smoke.mjs
// Needs toys-src's npm install, with Chromium.
// Headless Chromium uses SwiftShader and runs at ~1-2fps, so waits are long
// and this checks behaviour, not feel.
import { chromium } from "../../node_modules/playwright/index.mjs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const url = "file://" + path.resolve(here, "../../../demo-wikis/glassriver/output/index.html");
const fail = (msg) => { console.error("FAIL:", msg); process.exitCode = 1; };
const ok = (msg) => console.log("ok:", msg);

const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM_PATH || undefined, // optional override
	args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(url);
await page.waitForTimeout(6000);

const story = () => page.evaluate(() => $tw.wiki.getTiddlerList("$:/StoryList"));
const state = () => page.evaluate(() => [
	document.documentElement.classList.contains("tc-glass-active"),
	!!document.querySelector(".tc-glass-canvas")
]);

// 1. Active on load
let [active, canvas] = await state();
active && canvas ? ok("storyview active with canvas") : fail("storyview not active on load");

// 2. Rim drag (mouse on frame padding) reorders the story
const before = await story();
const bb = await (await page.$(".tc-tiddler-frame[data-tiddler-title='Glass River']")).boundingBox();
let x = bb.x + 12, y = bb.y + 12;
await page.mouse.move(x, y); await page.mouse.down();
for (let i = 1; i < 15; i++) { await page.mouse.move(x + i * 5, y + i * 30); await page.waitForTimeout(250); }
await page.mouse.up();
await page.waitForTimeout(3000);
const afterRim = await story();
afterRim[0] !== before[0] ? ok("rim drag reordered: " + afterRim.join(", ")) : fail("rim drag did not reorder");

// 3. Long-press on title then drag moves it back, and does not navigate
const h = await (await page.$(".tc-tiddler-frame[data-tiddler-title='Glass River'] h2.tc-title")).boundingBox();
x = h.x + 20; y = h.y + 10;
const histLen = await page.evaluate(() => $tw.wiki.getTiddlerData("$:/HistoryList", []).length);
await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(700);
for (let i = 1; i < 12; i++) { await page.mouse.move(x, y - i * 35); await page.waitForTimeout(250); }
await page.mouse.up();
await page.waitForTimeout(1500);
const afterLong = await story();
afterLong[0] === "Glass River" ? ok("long-press drag reordered back") : fail("long-press drag did not reorder: " + afterLong);
const histLen2 = await page.evaluate(() => $tw.wiki.getTiddlerData("$:/HistoryList", []).length);
histLen2 === histLen ? ok("release after drag did not follow link") : fail("release after drag navigated");

// 4. Switching storyview off tears down, and back on restores
await page.evaluate(() => $tw.wiki.setText("$:/view", "text", null, "classic"));
await page.waitForTimeout(1500);
[active, canvas] = await state();
!active && !canvas ? ok("classic view removes canvas") : fail("canvas left behind in classic view");
const transforms = await page.evaluate(() => [...document.querySelectorAll(".tc-tiddler-frame")].map((e) => e.style.transform).join(""));
transforms === "" ? ok("frame transforms cleared") : fail("frame transforms left behind");
await page.evaluate(() => $tw.wiki.setText("$:/view", "text", null, "glass"));
await page.waitForTimeout(3000);
[active, canvas] = await state();
active && canvas ? ok("glass view restored") : fail("glass view not restored");

errors.length ? fail("page errors: " + errors.join(" | ")) : ok("no page errors");
await browser.close();
