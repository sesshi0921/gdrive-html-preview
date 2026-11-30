/**
 * @file Driveのファイルビューアで開いたHTMLファイルを、ヘッダーの下に重ねるプレビューに差し替える。
 * DriveはSPAでURLもタイトルも再読込なしに変わるため、1秒ごとに現在のファイルを確認する。
 */

const FILE_ID = /\/file\/d\/([\w-]+)/;
const HTML_TITLE = /\.html?(\s-\s|$)/i;
const HTML_NAME = /\.html?$/i;
const OPEN_WITH = /アプリで開く|Open with/;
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
 * Driveのヘッダー右上にある「アプリで開く」ボタンの位置を返す。
 * ビューアが一覧の上に重なる表示では、ボタンは同一オリジンの /viewer/main の iframe の中にある。
 * @returns ボタンの矩形。見つからなければ undefined
 */
function openWithRect() {
  const viewer = document.querySelector('iframe[src*="/viewer/main"]');
  const buttons = (viewer ? viewer.contentDocument : document)?.querySelectorAll('[role=button], button') ?? [];
  const target = [...buttons].find((el) => OPEN_WITH.test(el.textContent) && !el.querySelector('[role=button], button'));
  return target?.getBoundingClientRect();
}

/**
 * Driveのヘッダーを隠さないよう、プレビューをヘッダーの下に置き、切り替えボタンを「アプリで開く」の左に置く。
 * ヘッダーは「アプリで開く」を縦中央に持つため、ヘッダーの高さはボタンの上端と下端の和になる。
 * ボタンが見つからない画面では、全面に重ねてボタンを右下に置く。
 */
function place() {
  const rect = openWithRect();
  mounted.root.style.top = `${rect ? rect.top + rect.bottom : 0}px`;
  Object.assign(
    mounted.button.style,
    rect
      ? {
          top: `${rect.top}px`,
          bottom: 'auto',
          right: `${document.documentElement.clientWidth - rect.left + 8}px`,
          height: `${rect.height}px`,
        }
      : { top: 'auto', bottom: '16px', right: '16px', height: 'auto' },
  );
}

/**
 * プレビューを重ねる。本文の取得が終わるまでは重ねず、ボタンに状況を出す。
 * 非表示のまま描画するとページ内スクリプトが幅0で初期化されるため、表示してから本文を渡す。
 * @param id - DriveのファイルID
 */
function mount(id) {
  const root = document.createElement('div');
  root.style.cssText = `position:fixed;inset:0;z-index:${Z_PREVIEW};background:#fff`;
  root.hidden = true;
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:100%;height:100%;border:0';
  frame.src = chrome.runtime.getURL('sandbox.html');
  root.append(frame);

  const button = document.createElement('button');
  button.style.cssText =
    `position:fixed;z-index:${Z_PREVIEW + 1};box-sizing:border-box;min-height:32px;padding:0 16px;` +
    'border:1px solid #8e918f;border-radius:18px;background:#1f1f1f;color:#e3e3e3;font:500 14px sans-serif;cursor:pointer';
  button.textContent = 'プレビュー読込中…';
  button.disabled = true;
  button.addEventListener('click', () => {
    root.hidden = !root.hidden;
    button.textContent = root.hidden ? 'プレビュー表示' : 'ソース表示';
  });

  document.body.append(root, button);
  mounted = { id, root, button };
  place();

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
  } else {
    place();
  }
}

setInterval(sync, POLL_MS);
sync();
