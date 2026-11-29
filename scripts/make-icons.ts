import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

// One-off: makes the app icons in public/brand from the logo mark (public/brand/flakelens-favicon.svg), for the web app manifest (DEV-45).
// Run it only when the logo changes: `node scripts/make-icons.ts`. The PNG files are committed. Chromium draws each icon: the mark
// on the dark app background (#0d1117), at 72% of the icon for the normal icons and 52% for the maskable one, so the mark stays
// inside the 80% safe circle that phones crop to.
const mark = readFileSync('public/brand/flakelens-favicon.svg', 'utf8').replace(/<svg[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">');
const ICONS = [
  { file: 'icon-192.png', size: 192, scale: 0.72 },
  { file: 'icon-512.png', size: 512, scale: 0.72 },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.52 },
];

const browser = await chromium.launch();
for (const { file, size, scale } of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const inner = Math.round(size * scale);
  await page.setContent(
    `<body style="margin:0;background:#0d1117;display:grid;place-items:center;width:${size}px;height:${size}px"><div style="width:${inner}px;height:${inner}px">${mark}</div></body>`,
  );
  await page.locator('svg').evaluate((el, px) => el.setAttribute('style', `width:${px}px;height:${px}px`), inner);
  writeFileSync(`public/brand/${file}`, await page.screenshot({ type: 'png' }));
  await page.close();
}
await browser.close();
