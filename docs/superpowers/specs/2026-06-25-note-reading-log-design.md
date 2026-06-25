# note読書ログ — 設計書

- 日付: 2026-06-25
- ステータス: 承認済み(設計フェーズ)
- 置き場所: `読書関連/note-reading-log/`

## 1. 目的

note.com で読んだ記事を「記録・管理」する個人用ツール。記事URLを貼るだけでメタ情報を自動取得し、ステータス・評価・感想・タグを付けて振り返れるようにする。

## 2. スコープ

### やること(MVP)
- note記事URLを貼付 → タイトル/著者/サムネ/概要を自動取得してカード化
- ステータス管理:`あとで読む / 読んでる途中 / 読んだ`
- 5段階評価・自由タグ・感想メモ
- キーワード検索 + ステータス/タグ/著者での絞り込み + 並び替え
- ヘッダーに件数サマリ(総数・あとで読む・読了 など)
- JSONエクスポート/インポートによるバックアップ

### やらないこと(YAGNI)
- クラウド同期・複数端末同期(localStorageのみ)
- ログイン/マルチユーザー
- note以外のSNS連携、記事全文の保存
- note.comへの投稿機能

## 3. 技術構成

- ビルド: **Vite**
- パッケージマネージャ: **pnpm**
- 言語: **素のJS(ESM)+ CSS**(フレームワークなし)
- 永続化: **localStorage**(JSONエクスポート/インポートでバックアップ)
- テスト: **Vitest**(純粋ロジックのみ対象)
- 開発ポート: **5290**(他プロジェクトと重複回避)
- メタ取得: **corsproxy.io** 経由で note 記事HTMLを取得(tech-nightly と同手法)

## 4. アーキテクチャ(関心の分離)

```
src/
  lib/                # 純粋ロジック(Vitestでテスト)
    parseNote.js      # HTML文字列 → メタ情報オブジェクト
    store.js          # 記事配列に対する純粋CRUD
    filter.js         # 検索・絞り込み・並び替え
    url.js            # URL正規化 / ID導出 / note.com判定
  io/                 # 副作用の薄いラッパ(テスト対象外)
    fetchNote.js      # corsproxy経由でHTML取得(async)
    storage.js        # localStorage 読み書き
  ui/                 # 描画とイベント
    render.js         # カードグリッド/ヘッダー描画
    addBar.js         # URL追加バー + プレビュー + 手動フォーム
    filterBar.js      # 検索/絞り込み/並び替えUI
    editModal.js      # 記事編集モーダル
    backup.js         # JSON入出力UI
  main.js             # 起動・状態保持・各UIの結線
index.html
styles.css
```

設計原則:
- `lib/` は副作用なし・I/O なし。入力に対して出力を返すだけ → 単体テスト可能。
- `io/` は外界との境界を薄く閉じ込める。失敗は例外/nullで返し、UI側で処理。
- UI は状態を直接持たず、`main.js` が単一の `articles` 配列(真実の源)を保持。各操作後に保存して再描画。

## 5. データモデル

1記事のレコード:

```js
{
  id,           // string: URLから導出した安定ID
  url,          // string: 正規化済みURL
  title,        // string
  author,       // string(取れなければ空)
  authorUrl,    // string | null
  thumbnail,    // string(画像URL) | null
  excerpt,      // string: 概要(og:description)
  publishedAt,  // string(ISO) | null: JSON-LDから
  status,       // 'toread' | 'reading' | 'read'
  rating,       // number 0–5(0 = 未評価)
  tags,         // string[]
  memo,         // string: 感想
  addedAt,      // number(epoch ms): 登録時刻
  readAt        // number | null: status を 'read' にした時刻
}
```

ステータス表示名:
- `toread` → 「あとで読む」
- `reading` → 「読んでる途中」
- `read` → 「読んだ」

永続化フォーマット(localStorage / エクスポートJSON):

```js
{ version: 1, articles: [ ...上記レコード ] }
```

## 6. モジュール仕様(純粋ロジック)

### `lib/url.js`
- `normalizeUrl(input)` → 末尾スラッシュ・クエリ(トラッキング系)を除去した正規URL。失敗時は例外。
- `idFromUrl(url)` → URLパスから安定ID(例: `note.com/{user}/n/{id}` の `{id}` 部、無ければパスのハッシュ的文字列)。
- `isNoteUrl(url)` → note.com もしくは note 独自ドメイン判定(boolean)。

### `lib/parseNote.js`
- `parseNoteMetadata(html, url)` → `{ title, author, authorUrl, thumbnail, excerpt, publishedAt }`
  - OGP(`og:title` / `og:description` / `og:image`)を優先取得。
  - `application/ld+json`(JSON-LD)から `author.name` / `datePublished` を補完。
  - 著者URLは JSON-LD もしくは記事URLのユーザー部から導出。
  - **欠損耐性**:取れない項目は空文字 or null。例外は投げずに部分結果を返す。
  - DOM解析は `DOMParser`(ブラウザ標準)を使用。テストでは jsdom 環境(Vitest)で動作。

### `lib/store.js`(元配列を変更しない純粋関数)
- `addArticle(articles, record)` → 常に `{ articles, duplicateId }` を返す。URL重複時は追加せず `duplicateId` に既存ID、追加成功時は `duplicateId: null`。
- `updateArticle(articles, id, patch, now)` → 該当を更新し新しい配列を返す。`status` が `read` に変わったら `readAt` を `now` でセット。
- `removeArticle(articles, id)` → 新しい配列を返す。
- `setStatus(articles, id, status, now)` → updateArticle の薄いラッパ。
- ※「現在時刻 `now`」は引数で受け取り、関数自体は純粋に保つ(テスト容易性)。

### `lib/filter.js`
- `filterAndSort(articles, { keyword, status, tag, author, sortBy })`
  - `keyword`: title/author/memo/tags を対象に部分一致(大小無視)。
  - `status`: `'all' | 'toread' | 'reading' | 'read'`。
  - `tag` / `author`: 完全一致での絞り込み(未指定なら無視)。
  - `sortBy`: `'added'`(追加日新しい順, 既定)/ `'read'`(読了日新しい順)/ `'rating'`(評価高い順)。
  - 純粋関数。元配列は変更しない。

## 7. I/O 仕様

### `io/fetchNote.js`
- `fetchArticleHtml(url)` → `https://corsproxy.io/?url=...` 経由で記事HTML文字列を返す(async)。
- 失敗(ネットワーク/プロキシ/非200)は例外を投げる。リトライはしない(UI側でフォールバック)。

### `io/storage.js`
- `load()` → localStorage から `{version, articles}` を読み、`articles` を返す。破損/未設定なら `[]`。
- `save(articles)` → `{version:1, articles}` を保存。

## 8. 画面とデータフロー

### 追加フロー
1. URL貼付 → 「取得」押下
2. `normalizeUrl` → 既存重複なら「すでに登録済み」+ 既存カードへジャンプして終了
3. `fetchArticleHtml` → `parseNoteMetadata` → **編集可能なプレビューカード**を表示
4. 取得失敗時 → 「自動取得に失敗。手動で入力してください」+ URL記入済みの手動フォーム
5. 「追加」→ `store.addArticle` → `storage.save` → 再描画

### 編集フロー
- カードクリック → モーダルで status / rating / tags / memo を編集 → 保存 → save → 再描画
- モーダルから削除も可能(確認あり)

### 絞り込みフロー
- 検索語・ステータスタブ・タグ・著者・並び替えの変更 → `filterAndSort` → グリッド再描画
- フィルタ状態は localStorage に保持しない(セッション内のみ)

### ヘッダー
- 総数 / あとで読む / 読んでる途中 / 読んだ の件数を表示

## 9. エラー処理(ユーザー入力を失わない方針)

| 事象 | 挙動 |
|---|---|
| 取得失敗(プロキシ落ち/CORS/404) | 手動入力フォームにフォールバック(URL記入済み) |
| URL重複 | 「すでに登録済み」表示 + 既存カードへスクロール |
| note.com 以外のURL | 警告しつつ汎用OGPで取得を試行(登録は許可) |
| localStorage 破損/読込失敗 | try/catch で空状態にフォールバック |
| サムネ画像の読込失敗 | プレースホルダ画像に差し替え |
| インポートJSON不正 | 取り込まず警告。既存データは保持 |

## 10. テスト方針(Vitest)

- `parseNote`: サンプルnote記事HTML(OGP + JSON-LD)から各項目を正しく抽出 / 欠損時の耐性 / note以外の汎用HTML。
- `store`: add(重複排除)/ update / remove / setStatus、`read` 化で `readAt` セット。
- `filter`: keyword × status × tag × author × sortBy の代表組合せ。
- `url`: normalize(クエリ除去)・idFromUrl・isNoteUrl。
- UI(`io/`・`ui/`)は単体テスト対象外。`lib/` のカバレッジを重視。

## 11. 受け入れ基準(完成の定義)

1. note記事URLを貼って「取得」→ タイトル/著者/サムネ/概要が出てカード追加できる。
2. 取得が失敗しても手動入力で登録できる(入力が消えない)。
3. ステータス・評価・タグ・感想を編集して保存でき、リロード後も保持される。
4. 検索・ステータス/タグ/著者の絞り込み・並び替えが動く。
5. JSONエクスポート→インポートでデータを復元できる。
6. `lib/` の Vitest が全て green。
7. `pnpm dev`(port 5290)で起動し、上記が手動確認できる。

## 12. 未確定/将来課題

- corsproxy.io の安定性に依存(将来、別プロキシや軽量バックエンドへ差し替え余地)。
- note の HTML 構造変更で `parseNote` の調整が必要になる可能性 → サンプルHTMLでテスト固定しておく。
- 公開(GitHub Pages 等)はMVP外。必要になれば別途。
