# note読書ログ ブラウザ拡張化 — 設計書

- 日付: 2026-06-29
- ステータス: 承認済み(設計フェーズ)
- 前提: MVP(Vite Webアプリ)は完成・main統合済み・Vercel公開済み

## 1. 目的

note記事を閲覧中に、ツールバーボタン→ポップアップで**現在の記事を1クリック記録**できるクロスブラウザ拡張(Chrome系/Firefox, Manifest V3)にする。content scriptがページから直接メタ情報を取るため、**CORSプロキシ不要**(Web版で不安定だった自動取得問題を拡張側では回避)。

## 2. スコープ

### やること
- ツールバー**ポップアップ**で現在のnote記事を記録(タイトル/著者/サムネ/概要を自動取得、ステータス/評価/タグ/感想をその場で付与)
- **一覧管理画面**を拡張ページ(別タブ)として提供(= 既存アプリをそのまま)
- Chrome/Edge/Brave/Arc + Firefox 両対応(MV3)
- `pnpm build:ext` で拡張をビルドし、Firefox用 `.xpi` を生成
- 既存の **Vite Webアプリ(Vercel)はそのまま維持**(同一リポジトリ・同一`src`から両方をビルド)
- GitHub(public, `Jinshin2534/note-reading-log`)に公開

### やらないこと(YAGNI)
- 拡張⇔Web版のデータ自動同期(別オリジンのため不可。JSON入出力で手動移行)
- バックグラウンド常駐処理・通知・コンテキストメニュー(default_popupで成立するため不要)
- ストア(Chrome Web Store / AMO)への提出作業(導入はload unpacked / xpi)

## 3. 全体方針

- 既存の `src/lib`・`src/io`・`src/ui` は**無改造で再利用**。`src/main.js` のみ、他コンテキスト同期用の `storage` イベント購読を**1ブロックだけ追記**(Web版でも多タブ同期になり無害)。
- 拡張固有のコードは `extension/` に分離。
- API差は `const ext = globalThis.browser ?? globalThis.chrome` で吸収(調べ物ナビと同方針)。
- アプリ名(manifest name): **note読書ログ**。

## 4. ディレクトリ構成

```
src/                      # 既存(lib/io/ui は無改造、main.js のみstorage同期1ブロック追記)
  lib/ io/ ui/ main.js
extension/                # 新規
  manifest.json           # MV3, Chrome+Firefox両対応
  popup.html              # 記録ポップアップのマークアップ
  popup.js                # 記録ロジック(src/lib, src/io を import)
  popup.css               # ポップアップ専用スタイル
  content.js              # note.com上で現在記事を抽出(parseNoteMetadata再利用)
  app.html                # 一覧管理(既存アプリのエントリ。src/main.js を読む)
  ext.js                  # browser/chrome ブリッジ + 薄いPromiseラッパ
  icons/                  # icon-16.png / icon-48.png / icon-128.png
scripts/
  build-ext.mjs           # 2段ビルド + manifest/icon配置 + xpi zip
vite.config.ext.js        # 拡張ページ(popup.html/app.html)用ビルド設定
```

## 5. コンポーネント仕様

### 5.1 content.js(note.com で動作・IIFE)
- `runtime.onMessage` で `{type:'getArticle'}` を受け、`parseNoteMetadata(document.documentElement.outerHTML, location.href)` の結果(`{title,author,authorUrl,thumbnail,excerpt,publishedAt}`)に `url`(正規化済み)を加えて返す。
- 既存 `src/lib/parseNote.js`・`src/lib/url.js` を**そのまま import**(IIFEにバンドル)。プロキシ不要。
- content scriptはESM不可のため、ビルドで**IIFE単体ファイル**にする。

### 5.2 popup(popup.html + popup.js + popup.css・拡張ページ/ESM可)
- 起動時: `ext.tabs.query({active:true,currentWindow:true})` → `ext.tabs.sendMessage(tabId,{type:'getArticle'})`。
- **成功**(note記事ページ): 編集可能ミニフォーム(タイトル/著者=自動入力、ステータス[あとで読む/読んでる途中/読んだ]、評価0–5、タグ[カンマ区切り]、感想)を表示。
- **記録**: `addArticle(load(), record)` → 重複なら「登録済み」+「一覧で開く」、新規なら `save` → 「記録しました」表示後にポップアップを閉じる/リセット。`record` は既存データモデル準拠(`id=idFromUrl(url)`、`addedAt=Date.now()`、`status==='read'`なら`readAt`)。
- **失敗/非note**(sendMessage不達): 「note記事のページで開いてください」+「一覧を開く」ボタン。
- 「**一覧を開く**」: `ext.tabs.create({url: ext.runtime.getURL('app.html')})`。
- 再利用: `src/io/storage.js`(load/save)、`src/lib/store.js`(addArticle)、`src/lib/url.js`(idFromUrl)、`src/ui/render.js`(escapeHtml/escapeAttr)。

### 5.3 app.html(一覧管理・拡張ページ)
- 既存 `index.html`/`src/main.js` をエントリにそのまま使用(グリッド/絞り込み/編集/バックアップ)。
- 追加: `window.addEventListener('storage', …)` で**他コンテキスト(ポップアップ)からの追加を自動再描画**。
  - `src/main.js` に「storageイベントで `state.articles = load()` → 再描画」を1ブロック追加(Web版でも無害=多タブ同期になる)。
- 既存のURL貼付追加(corsproxy→allorigins)もフォールアウトとして残る。

### 5.4 ext.js(ブリッジ)
- `export const ext = globalThis.browser ?? globalThis.chrome`
- `tabs.sendMessage`/`tabs.query`/`tabs.create` をPromiseで扱う薄いラッパ(Chromeのcallback / Firefoxのpromise差を吸収)。

### 5.5 manifest.json(MV3)
```json
{
  "manifest_version": 3,
  "name": "note読書ログ",
  "version": "0.1.0",
  "description": "note記事の読書記録。閲覧中の記事をワンクリックで記録・管理。",
  "permissions": ["tabs"],
  "host_permissions": ["*://note.com/*"],
  "action": { "default_popup": "popup.html", "default_title": "note読書ログに記録" },
  "content_scripts": [
    { "matches": ["*://note.com/*"], "js": ["content.js"], "run_at": "document_idle" }
  ],
  "icons": { "16": "icons/icon-16.png", "48": "icons/icon-48.png", "128": "icons/icon-128.png" },
  "browser_specific_settings": {
    "gecko": { "id": "note-reading-log@ranzo.project", "strict_min_version": "121.0" }
  }
}
```

## 6. データとストレージ

- 単一ストア = **拡張オリジン(chrome-extension://)の localStorage**(キー `note-reading-log`、形式 `{version:1, articles:[...]}`)。popupとapp.htmlは同一オリジンで共有 → `src/io/storage.js` 無改造。
- content scriptはストレージに触れない(スクレイプして返すだけ)。
- 拡張データはVercel版(別オリジン)とは**独立**。移行は既存のJSONエクスポート/インポート。

## 7. ビルド/パッケージング

- `pnpm build`(既存・Vercel用): 無改造。`index.html`→`dist/`。
- `pnpm build:ext`(新規・`scripts/build-ext.mjs`):
  0. `extension/app.html` は既存 `index.html` と同内容(全機能の一覧アプリ。`src/main.js`/`styles.css`を読む)。拡張ページは `chrome-extension://` から読まれるため、ビルド設定で **`base: './'`(相対パス)** を必須にする。
  1. `vite build --config vite.config.ext.js` で拡張**ページ**(popup.html, app.html)をESMビルド → `extension-dist/`。
  2. content.js を**IIFE単体**でビルド(lib mode, `formats:['iife']`)→ `extension-dist/content.js`。
  3. `extension/manifest.json` と `extension/icons/` を `extension-dist/` にコピー。
  4. `extension-dist/` を `zip -X -FS dist/note-reading-log-<version>.xpi …` で `.xpi` 化(Firefox)。
- Chrome系: `extension-dist/` を「パッケージ化されていない拡張機能を読み込む」。
- `.gitignore` に `extension-dist/` を追加(`dist/` は既存で除外済み)。
- アイコン: テーマ色(#2cb696)ベースのブック/ノート風を簡素に生成(16/48/128)。

## 8. エラー処理

| 事象 | 挙動 |
|---|---|
| 非note記事ページでポップアップ起動 | 「note記事のページで開いてください」+「一覧を開く」 |
| content scriptへの sendMessage 失敗 | 上と同様にフォールバック(クラッシュしない) |
| 抽出メタが部分欠損 | 既存`parseNoteMetadata`の欠損耐性に従い、空欄は手動補完可 |
| 重複URL | 「登録済み」表示 + 一覧で該当へ |
| localStorage破損 | 既存`load()`が`[]`にフォールバック |

## 9. テスト方針

- 純粋ロジック(parseNote/store/url/filter/importData)は既存 **Vitest 50件** でカバー済み。抽出は`parseNoteMetadata`再利用のため追加ロジック最小。
- 新規の純粋ヘルパが生じた場合のみVitest追加(例: content応答→record整形を純粋関数化するなら)。
- popup/content/ext は拡張グルー(UI同様に単体テスト対象外)。
- **ビルド検証**(私が実施): `pnpm build`(Web)と`pnpm build:ext`が成功、`extension-dist/`に必要ファイル一式(manifest/ popup.html/ app.html/ content.js[IIFE]/ icons)が揃う、manifestがJSONとして妥当、content.jsが構文OK。
- ⚠️ **実ブラウザでの拡張ロード(load unpacked / xpi導入)QAはサンドボックス不可** → 最終実機確認はユーザー側。READMEに導入手順を明記。

## 10. 受け入れ基準

1. `pnpm build:ext` が成功し、`extension-dist/` に拡張一式 + `dist/note-reading-log-<ver>.xpi` が生成される。
2. manifestがMV3として妥当で、Chrome/Firefox両方のキー(action/content_scripts/gecko)を含む。
3. content.jsがIIFEで、`getArticle`メッセージに記事メタを返す実装になっている(コードレビューで確認)。
4. popupが「記録」「一覧を開く」「非note時フォールバック」を実装している。
5. app.htmlが既存一覧UIとして動作し、storageイベントで自動再描画する。
6. 既存の `pnpm build`(Vercel)と Vitest 50件が引き続きgreen(回帰なし)。
7. GitHub(public, `Jinshin2534/note-reading-log`)にpush済み、READMEにWeb版+拡張の導入手順。

## 11. GitHub公開

- `gh repo create Jinshin2534/note-reading-log --public --source=. --remote=origin --push`(feat/extension統合後のmainをpush)。
- READMEに追記: 拡張の入れ方(Chrome系: load unpacked / Firefox: xpi or about:debugging)、Web版URL。

## 12. 将来課題

- 拡張⇔Web版のデータ同期(要バックエンド or chrome.storage.sync)。
- note以外(はてな等)への対応や、note記事内「スキ数」取得などのリッチ化。
- ストア提出(署名・審査)。
