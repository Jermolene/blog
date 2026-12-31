// Shared setup for the headless tests. Chromium with SwiftShader gives WebGL 2 and WebGPU with no GPU.
// The page's requestAnimationFrame is replaced so tests drive frames by hand with step(n);
// a software renderer is too slow to keep up with real clicks otherwise.
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import fs from 'fs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PAGE = pathToFileURL(path.join(here, '../../../static-assets/toys/lustre/index.html')).href;
export const OUT = path.join(here, 'out')  // baseline/ holds stills from the handed-over version;
fs.mkdirSync(OUT, { recursive: true });

export async function open({ width = 480, height = 410, hdr = false, url = PAGE } = {}) {
  const browser = await chromium.launch({ args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-webgpu-adapter=swiftshader'] });
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' }); // reduce = no 550ms tween
  page.on('pageerror', e => console.log('PAGE ERROR', e.message));
  page.on('console', m => m.type() === 'error' && console.log('console', m.text().slice(0, 300)));
  // Google Fonts may be unreachable; serve the letter's script font locally if @fontsource is installed
  const woff = path.join(here, 'node_modules/@fontsource/pinyon-script/files/pinyon-script-latin-400-normal.woff2');
  await page.route('**/*googleapis*/**', r => fs.existsSync(woff)
    ? r.fulfill({ contentType: 'text/css', body: `@font-face{font-family:"Pinyon Script";src:url(data:font/woff2;base64,${fs.readFileSync(woff).toString('base64')})}` })
    : r.abort());
  await page.addInitScript(hdr => {
    window.F = []; window.requestAnimationFrame = f => (window.F = [f], 0);
    if (hdr) { // pretend the screen is HDR, and let tests read the WebGPU canvas back
      const mm = window.matchMedia;
      window.matchMedia = q => /dynamic-range/.test(q) ? { matches: true, addEventListener() {} } : mm.call(window, q);
      if (window.GPUCanvasContext) {
        const c = GPUCanvasContext.prototype.configure, g = GPUCanvasContext.prototype.getCurrentTexture;
        GPUCanvasContext.prototype.configure = function (d) { window.DEV = d.device; window.CFG = d; return c.call(this, { ...d, usage: 17 }); };
        GPUCanvasContext.prototype.getCurrentTexture = function () { return (window.TX = g.call(this)); };
      }
    }
  }, hdr);
  // HDR needs a secure context (WebGPU); file:// is fine for everything else
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(hdr ? 3000 : 1500);
  const step = (n = 1) => page.evaluate(n => { for (let i = 0; i < n; i++) window.F[0]?.(performance.now()); }, n);
  const preset = name => page.evaluate(n => document.querySelector(`[data-pre="${n}"]`).click(), name);
  const presets = () => page.evaluate(() => [...document.querySelectorAll('[data-pre]')].map(b => b.dataset.pre));
  const state = async () => JSON.parse(await page.evaluate(() => localStorage.lustre || '{}'));
  // window.lustreStill(longEdge, asHdr) renders a converged still and returns a PNG Blob
  const still = async (file, long = 640, asHdr = false) => {
    const d = await page.evaluate(async ([l, h]) => {
      const b = await window.lustreStill(l, h);
      return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
    }, [long, asHdr]);
    fs.writeFileSync(path.join(OUT, file), Buffer.from(d.split(',')[1], 'base64'));
  };
  return { browser, page, step, preset, presets, state, still };
}
