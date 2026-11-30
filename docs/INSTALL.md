# 導入手順

Chrome Web Store には公開していないため、デベロッパーモードで読み込む。

## 前提

- Google Chrome(Manifest V3 対応の現行版)
- Drive にログイン済みのアカウント

## 方法1: リリースの zip から入れる

1. [Releases](https://github.com/sesshi0921/gdrive-html-preview/releases) から最新の `gdrive-html-preview-v<version>.zip` をダウンロードする
2. 任意のフォルダに展開する。展開先は拡張機能を使う間、消さない
3. Chrome で `chrome://extensions` を開く
4. 右上の「デベロッパー モード」をオンにする
5. 「パッケージ化されていない拡張機能を読み込む」を押し、展開したフォルダ(中に `manifest.json` がある階層)を選ぶ

## 方法2: ソースから入れる

```bash
git clone https://github.com/sesshi0921/gdrive-html-preview.git
```

手順は方法1の 3 から。5 では、クローンした中の `extension` フォルダを選ぶ。

## 動作確認

1. Drive に `.html` ファイルを置く
2. Drive でそのファイルをダブルクリックして開く
3. ソースコードではなくページの表示が出て、ヘッダーの「アプリで開く」の左に「ソース表示」ボタンがあれば成功

すでに開いていた Drive のタブは、拡張機能の導入後に再読み込みする。

## 更新

- 方法1: 新しい zip を同じフォルダに上書き展開し、`chrome://extensions` で拡張機能の更新ボタン(円形の矢印)を押す
- 方法2: `git pull` し、同じく更新ボタンを押す

## うまく動かないとき

| 症状 | 確認 |
|---|---|
| ソースのまま変わらない | Drive のタブを再読み込みする。`chrome://extensions` で拡張機能がオンか確認する |
| ボタンに `プレビュー失敗 (HTTP 403)` | ファイルのダウンロード権限が無い。オーナーに権限を確認する |
| 複数アカウントで別のアカウントのファイルが取れない | URL の `authuser` が開いているアカウントと合っているか確認する |
| 画像や CSS が出ない | HTML が同じフォルダの別ファイルを相対パスで参照している。README の既知の制約を参照 |

## アンインストール

`chrome://extensions` で「Google Drive HTML Preview」の「削除」を押す。
