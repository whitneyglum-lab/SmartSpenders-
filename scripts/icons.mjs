// Redraws every app icon from assets/icon.svg: node scripts/icons.mjs
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = new URL("..", import.meta.url).pathname;
const svg = await readFile(`${root}assets/icon.svg`, "utf8");
// Android crops its icon to a circle, and the splash screen sits on its own color: both want the art alone, with room around it.
const art = svg.replace(/<rect id="ground"[^>]*>/, "").replace('<g id="art">', '<g id="art" transform="translate(512 512) scale(0.72) translate(-512 -500)">');

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, size, source] of [
  ["assets/icon.png", 1024, svg],
  ["assets/adaptive-icon.png", 1024, art],
  ["public/icon-512.png", 512, svg],
  ["public/icon-192.png", 192, svg],
  ["public/apple-touch-icon.png", 180, svg],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${source}`);
  await page.screenshot({ path: root + file, omitBackground: true });
}
await browser.close();
