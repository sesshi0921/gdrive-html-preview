/**
 * @file Drive上のファイル本体を取得する。
 * drive.google.com のページ(content script)からは drive.usercontent.google.com へのCORS付き取得ができないため、
 * host_permissions を持つservice workerが代わりにログイン済みCookie付きで取得する。
 */

const DOWNLOAD_URL = 'https://drive.usercontent.google.com/download';

/**
 * 本文をレスポンスヘッダ、次にmeta要素、最後にUTF-8の順で決めた文字コードで復号する。
 * @param buffer - 取得したバイト列
 * @param contentType - Content-Typeヘッダ値
 * @returns 復号した文字列
 */
function decode(buffer, contentType) {
  const head = new TextDecoder('latin1').decode(buffer.slice(0, 2048));
  const charset =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] ??
    'utf-8';
  return new TextDecoder(charset).decode(buffer);
}

/**
 * Driveのファイルを取得して本文を返す。
 * @param id - DriveのファイルID
 * @param authuser - 複数アカウント時のアカウント番号
 * @returns 成功時は {ok: true, html}、失敗時は {ok: false, reason}。reasonは画面に出す失敗理由
 */
async function fetchHtml(id, authuser) {
  const query = new URLSearchParams({ id, export: 'download', authuser });
  const response = await fetch(`${DOWNLOAD_URL}?${query}`, { credentials: 'include' });
  if (!response.ok) {
    return { ok: false, reason: `HTTP ${response.status}` };
  }
  const html = decode(await response.arrayBuffer(), response.headers.get('content-type') ?? '');
  return { ok: true, html };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'fetch-html') {
    return false;
  }
  fetchHtml(message.id, message.authuser).then(sendResponse, async (error) => {
    const granted = await chrome.permissions.contains({ origins: [`${new URL(DOWNLOAD_URL).origin}/*`] });
    sendResponse({ ok: false, reason: `${error.message} (取得先の権限: ${granted ? 'あり' : 'なし'})` });
  });
  return true;
});
