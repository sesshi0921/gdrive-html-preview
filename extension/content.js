/**
 * @file Driveのファイルビューアで開いたHTMLファイルを、全画面のプレビューに差し替える。
 * DriveはSPAでURLもタイトルも再読込なしに変わるため、1秒ごとに現在のファイルを確認する。
 */

const FILE_ID = /\/file\/d\/([\w-]+)/;
const HTML_TITLE = /\.html?(\s-\s|$)/i;
const HTML_NAME = /\.html?$/i;
const POLL_MS = 1000;
const Z_PREVIEW = 2147483646;

let mounted = null;

/**
 * 複数アカウント利用時のアカウント番号をURLから読む。
 * @returns アカウント番号の文字列。URLに無ければ '0'
 */
function authUser() {
  return (
    new URLSearchParams(location.search).get('authuser') ??
    /[/]u[/](\d+)[/]/.exec(location.pathname)?.[1] ??
    '0'
  );
}

/** プレビューとトグルボタンをDOMから外す。 */
function unmount() {
  mounted?.root.remove();
  mounted?.button.remove();
  mounted = null;
}

/**
 * プレビューを重ねる。本文の取得が終わるまでは重ねず、ボタンに状況を出す。
 * 非表示のまま描画するとページ内スクリプトが幅0で初期化されるため、表示してから本文を渡す。
 * @param id - DriveのファイルID
 */
function mount(id) {
  const root = document.createElement('div');
  root.style.cssText = `position:fixed;inset:0;z-index:${Z_PREVIEW};background:#fff`;
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:100%;height:100%;border:0';
  frame.src = chrome.runtime.getURL('sandbox.html');
  root.append(frame);

  const button = document.createElement('button');
  button.style.cssText =
    `position:fixed;right:16px;bottom:16px;z-index:${Z_PREVIEW + 1};padding:6px 14px;` +
    'border:1px solid #dadce0;border-radius:16px;background:#fff;color:#202124;font:13px sans-serif;cursor:pointer';
  button.textContent = 'プレビュー読込中…';
  button.disabled = true;
  button.addEventListener('click', () => {
    root.hidden = !root.hidden;
    button.textContent = root.hidden ? 'プレビュー表示' : 'ソース表示';
  });
  root.hidden = true;

  document.body.append(root, button);
  mounted = { id, root, button };

  const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
  chrome.runtime.sendMessage({ type: 'fetch-html', id, authuser: authUser() }).then(async (result) => {
    await loaded;
    if (mounted?.root !== root) {
      return;
    }
    if (result.ok) {
      root.hidden = false;
      button.disabled = false;
      button.textContent = 'ソース表示';
      frame.contentWindow.postMessage(result.html, '*');
    } else {
      button.textContent = `プレビュー失敗: ${result.reason}`;
    }
  });
}

/**
 * 開いているファイルがHTMLなら、そのDriveファイルIDを返す。
 * 単独ページ(/file/d/<ID>/view)ではURLとタイトルで判定する。一覧の上に重なる表示ではURLがフォルダのままで
 * タイトルもフォルダ名になり、ファイルIDも載らない。そのため、表示中の /viewer/main の iframe(閉じるとサイズ0になる)と、
 * 選択行(tr[data-id])の名前列で判定する。
 * @returns ファイルID。HTMLファイルを開いていなければ undefined
 */
function openHtmlId() {
  const pageId = FILE_ID.exec(location.pathname)?.[1];
  if (pageId) {
    return HTML_TITLE.test(document.title) ? pageId : undefined;
  }
  const viewer = document.querySelector('iframe[src*="/viewer/main"]');
  const row = document.querySelector('tr[role=row][aria-selected=true][data-id]');
  const isHtml = [...(row?.cells ?? [])].some((cell) => HTML_NAME.test(cell.textContent.trim()));
  return viewer?.offsetWidth && isHtml ? row.dataset.id : undefined;
}

/** 開いているファイルがHTMLならプレビューを出し、そうでなければ外す。 */
function sync() {
  const id = openHtmlId();
  if (!id) {
    unmount();
  } else if (mounted?.id !== id) {
    unmount();
    mount(id);
  }
}

setInterval(sync, POLL_MS);
sync();
