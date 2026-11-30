/**
 * @file 拡張機能をChromiumに読み込み、モックしたDriveでプレビューの表示・スクリプト実行・
 * 親ページからの隔離・ソース表示との切り替え・HTML以外での非表示を確認する。
 * 製品版Chromeは --load-extension を無視するため、Playwright同梱のChromiumで実行する。
 * 事前に `npx playwright-core install chromium` を実行しておく。
 */
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const EXTENSION = resolve(import.meta.dirname, '../extension');
const DRIVE_PAGE = (title) => `<title>${title} - Google ドライブ</title><body>mock drive</body>`;
const SAMPLE = `<!doctype html><meta charset="utf-8"><h1 style="color:#c00">見出し</h1><p id="js">未実行</p>
<script>
  document.getElementById('js').textContent = 'JS実行OK';
  try { parent.document.title; document.getElementById('js').textContent += ' 隔離NG'; }
  catch (e) { document.getElementById('js').textContent += ' 隔離OK'; }
</script>`;

const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'ghp-')), {
  headless: false,
  args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
});
const downloads = [];
await context.route('https://drive.google.com/**', (route) => {
  const title = route.request().url().includes('/IMG/') ? 'photo.png' : 'test.html';
  return route.fulfill({ contentType: 'text/html', body: DRIVE_PAGE(title) });
});
await context.route('https://drive.usercontent.google.com/**', (route) => {
  downloads.push(route.request().url());
  return route.fulfill({ contentType: 'text/html; charset=utf-8', body: SAMPLE });
});

const page = await context.newPage();
await page.goto('https://drive.google.com/file/d/HTML1/view?authuser=1');
const frame = await page.waitForSelector('iframe').then((handle) => handle.contentFrame());
await frame.locator('h1').waitFor();

assert.equal(await frame.locator('h1').evaluate((el) => getComputedStyle(el).color), 'rgb(204, 0, 0)');
assert.equal(await frame.locator('#js').innerText(), 'JS実行OK 隔離OK');
assert.deepEqual(downloads, ['https://drive.usercontent.google.com/download?id=HTML1&export=download&authuser=1']);

await page.getByRole('button', { name: 'ソース表示' }).click();
assert.equal(await page.locator('iframe').isVisible(), false);
await page.getByRole('button', { name: 'プレビュー表示' }).click();
assert.equal(await page.locator('iframe').isVisible(), true);

await page.goto('https://drive.google.com/file/d/IMG/view');
await page.waitForTimeout(2500);
assert.equal(await page.locator('iframe').count(), 0);

await context.close();
console.log('e2e OK');
