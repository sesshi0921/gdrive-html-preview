# gdrive-html-preview

Google Drive で `.html` ファイルを開くと、ソースコードの代わりにブラウザで直接開いたときと同じ表示を出す Chrome 拡張機能。

## 動作

- 対象: Drive でファイルを開いていて、そのファイルが `*.html` または `*.htm` のとき。単独ページ(`/file/d/<ファイルID>/view`)と、フォルダ一覧の上に重なる表示(URLがフォルダのまま)の両方
- 動作: Drive のヘッダー(ファイル名・メニュー・「アプリで開く」・「共有」)の下にプレビューを重ねる。ヘッダーは隠さない。「アプリで開く」の左のボタンで、Drive 標準のソース表示と切り替える。ヘッダーの位置を取得できない画面では、全面に重ねてボタンを右下に置く
- 描画: HTML 内のスクリプト・スタイル・外部リソースは通常のページと同様に動く
- 隔離: プレビューは拡張機能の sandbox ページ(`extension/sandbox.html`)で描画する。HTML 内のスクリプトは Drive の Cookie・画面に触れない
- 取得: ファイル本文は `drive.usercontent.google.com` から、ログイン中のアカウントの権限で取得する。外部サーバーへは送らない

## 導入

[docs/INSTALL.md](docs/INSTALL.md) を参照。

## 構成

| パス | 役割 |
|---|---|
| `extension/manifest.json` | Manifest V3 定義。バージョンの正本 |
| `extension/content.js` | Drive のページで HTML ファイルを検出し、プレビューを重ねる |
| `extension/background.js` | ファイル本文を取得する service worker |
| `extension/sandbox.html` / `sandbox.js` | 取得した HTML を描画する隔離ページ |
| `icons/icon.svg` | アイコンの原本。`npm run build:icons` で `extension/icons/` に 16/32/48/128px の PNG を書き出す |
| `.github/workflows/ci.yml` | PR の検査 |
| `.github/workflows/release.yml` | `main` への反映でタグとリリースを作る |

## 既知の制約

- 相対パスで参照する画像・CSS(同じフォルダの別ファイル)は読み込めない。Drive 上にはファイル単体の URL しか無いため
- HTML 内のリンクを押すと、ページ全体ではなくプレビュー枠内で遷移する
- 共有リンクで閲覧権限が無いファイル、ダウンロードが禁止されているファイルは取得できず、ボタンに `プレビュー失敗 (HTTP 403)` のように表示する

## ブランチ運用とリリース

- `develop`: 既定ブランチ。変更は PR で入れる
- `main`: リリース用。`develop` からの PR だけを受け付ける
- 全 PR は `sesshi0921` の承認が必要。`develop` → `main` のマージができるのはリポジトリ管理者の `sesshi0921` のみ
- `main` に反映されると、`extension/manifest.json` の `version` から `v<version>` のタグと GitHub Release(拡張機能の zip 付き)を自動で作る
- リリースするには、`develop` で `manifest.json` の `version` を上げてから `main` への PR を出す。同じバージョンのタグが既にあると CI が失敗する

## 開発

動作確認の自動テストは、モックした Drive をかぶせた Chromium に拡張機能を読み込んで実行する。

```bash
npm install
npx playwright-core install chromium
npm run test:e2e
```

実行するとブラウザのウィンドウが開く。`e2e OK` と表示されれば成功。
