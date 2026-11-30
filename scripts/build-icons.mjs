import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const SIZES = [16, 32, 48, 128];
const SOURCE = resolve(import.meta.dirname, '../icons/icon.svg');
const OUTPUT = resolve(import.meta.dirname, '../extension/icons');

/**
 * icons/icon.svg から、manifest.json の icons に載せる PNG(16/32/48/128px、背景透過)を
 * extension/icons/ に書き出す。Playwright 同梱の Chromium で描画するため、事前に
 * `npx playwright-core install chromium` を実行しておく。
 */
async function buildIcons() {
  const svg = `data:image/svg+xml;base64,${readFileSync(SOURCE).toString('base64')}`;
  mkdirSync(OUTPUT, { recursive: true });
  const browser = await chromium.launch();
  for (const size of SIZES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<body style="margin:0;background:transparent"><img src="${svg}" width="${size}" height="${size}" style="display:block">`,
    );
    await page.screenshot({ path: resolve(OUTPUT, `icon-${size}.png`), omitBackground: true });
    await page.close();
  }
  await browser.close();
}

await buildIcons();
