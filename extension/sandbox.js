/**
 * 親から受けたHTML文字列でこのページ全体を置き換え、ファイルをブラウザで直接開いたときと同じ文書として描画する。
 * マニフェストのsandbox指定によりDriveのオリジンから隔離されるため、HTML内のスクリプトを実行しても
 * DriveのCookieや画面には触れない。
 * @param event - 親フレームからのmessageイベント。dataがHTML文字列
 */
function render(event) {
  if (event.source !== window.parent) {
    return;
  }
  document.open();
  document.write(event.data);
  document.close();
}

window.addEventListener('message', render, { once: true });
