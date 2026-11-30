/**
 * @file 拡張機能をChromiumに読み込み、モックしたDriveでプレビューの表示・スクリプト実行・
 * 親ページからの隔離・ソース表示との切り替え・HTML以外での非表示を確認する。
 * 単独ページ(/file/d/<ID>/view)と、フォルダ一覧の上に重なる表示(URLがフォルダのまま)の両方を対象にする。
 * 製品版Chromeは --load-extension を無視するため、Playwright同梱のChromiumで実行する。
 * 事前に `npx playwright-core install chromium` を実行しておく。
 */
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const EXTENSION = resolve(import.meta.dirname, '../extension');
const PREVIEW_FRAME = 'iframe[src^="chrome-extension://"]';
const DRIVE_PAGE = (title) => `<title>${title} - Google ドライブ</title><body>mock drive</body>`;
const FOLDER_PAGE = (name) => `<title>folder - Google ドライブ</title><body>
<table><tr role="row" aria-selected="true" data-id="ROW1"><td></td><td>HTML${name}</td><td>11月27日</td></tr></table>
<iframe src="/viewer/main?authuser=0" style="position:fixed;inset:0;width:100%;height:100%"></iframe></body>`;
const VIEWER_PAGE =
  '<meta charset="utf-8"><body><div role="button" style="position:fixed;top:14px;left:700px;width:136px;height:36px">アプリで開く</div></body>';
const SAMPLE =`<!doctype html><meta charset="utf-8"><h1 style="color:#c00">見出し</h1><p id="js">未実行</p>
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
  const { pathname, searchParams } = new URL(route.request().url());
  const name = searchParams.get('name') ?? 'test.html';
  const pages = {
    '/viewer/main': VIEWER_PAGE,
    '/drive/folders/F1': FOLDER_PAGE(name),
  };
  const body = pages[pathname] ?? DRIVE_PAGE(pathname.includes('/IMG/') ? 'photo.png' : name);
  return route.fulfill({ contentType: 'text/html', body });
});
await context.route('https://drive.usercontent.google.com/**', (route) => {
  if (route.request().url().includes('id=FAIL1')) {
    return route.abort();
  }
  downloads.push(route.request().url());
  return route.fulfill({ contentType: 'text/html; charset=utf-8', body: SAMPLE });
});

const page = await context.newPage();
await page.goto('https://drive.google.com/file/d/HTML1/view?authuser=1');
const frame = await page.waitForSelector(PREVIEW_FRAME).then((handle) => handle.contentFrame());
await frame.locator('h1').waitFor();

assert.equal(await frame.locator('h1').evaluate((el) => getComputedStyle(el).color), 'rgb(204, 0, 0)');
assert.equal(await frame.locator('#js').innerText(), 'JS実行OK 隔離OK');
assert.deepEqual(downloads, ['https://drive.usercontent.google.com/download?id=HTML1&export=download&authuser=1']);

await page.getByRole('button', { name: 'ソース表示' }).click();
assert.equal(await page.locator(PREVIEW_FRAME).isVisible(), false);
await page.getByRole('button', { name: 'プレビュー表示' }).click();
assert.equal(await page.locator(PREVIEW_FRAME).isVisible(), true);

await page.goto('https://drive.google.com/file/d/IMG/view');
await page.waitForTimeout(2500);
assert.equal(await page.locator(PREVIEW_FRAME).count(), 0);

downloads.length = 0;
await page.goto('https://drive.google.com/drive/folders/F1?name=sample.html');
await page.waitForSelector(PREVIEW_FRAME);
assert.equal(downloads.length, 1);
assert.match(downloads[0], /[?&]id=ROW1&/);

await page.waitForFunction(() => document.querySelector('div[style*="2147483646"]')?.style.top === '64px');
const box = await page.evaluate(() => {
  const { right, top, height } = document.querySelector('button').getBoundingClientRect();
  return { right: Math.round(right), top: Math.round(top), height: Math.round(height) };
});
assert.deepEqual(box, { right: 692, top: 14, height: 36 });

await page.evaluate(() => {
  document.querySelector('iframe[src*="/viewer/main"]').style.display = 'none';
});
await page.waitForTimeout(2500);
assert.equal(await page.locator(PREVIEW_FRAME).count(), 0);

await page.goto('https://drive.google.com/drive/folders/F1?name=photo.png');
await page.waitForTimeout(2500);
assert.equal(await page.locator(PREVIEW_FRAME).count(), 0);

await page.goto('https://drive.google.com/file/d/FAIL1/view');
await page.getByRole('button', { name: /プレビュー失敗: Failed to fetch \(取得先の権限: あり\)/ }).waitFor();
assert.equal(await page.locator(PREVIEW_FRAME).isVisible(), false);

await context.close();
console.log('e2e OK');
