# note読書ログ

note.com で読んだ記事を記録・管理するツールです。記事URLを貼る(または閲覧中の記事をワンクリック)で取り込み、**ステータス・評価・タグ・感想**を付けて振り返れます。データは使っているブラウザ内(localStorage)に保存され、サーバーには送信されません。

**2つの使い方があります:**
- 🌐 **Web版**(インストール不要): https://note-reading-log.vercel.app
- 🧩 **ブラウザ拡張**(Chrome系 / Firefox): 閲覧中のnote記事をワンクリックで記録

---

## 🌐 Web版の使い方

1. https://note-reading-log.vercel.app を開く
2. note記事のURLをコピーし、上部の入力欄に貼り付けて **「取得」** を押す
   - タイトル・著者・サムネイル・概要が自動で入ります(取得に失敗したら手動入力に切り替わります。入力は消えません)
3. **ステータス**(あとで読む / 読んでる途中 / 読んだ)・**評価**(★0〜5)・**タグ**(カンマ区切り)・**感想** を付けて **「追加」**
4. 記録した記事は **カード** で一覧表示。カードをクリックすると **編集・削除** できます
5. 上部のバーで **検索**(タイトル・著者・感想・タグ)/ **絞り込み**(ステータス・タグ・著者)/ **並び替え**(追加日・読了日・評価)
6. **「エクスポート」** でJSONバックアップを保存、**「インポート」** で復元(別端末への移行もこれで)

> メモ: データはそのブラウザのローカル保存です。別のブラウザ/端末とは共有されないので、移したいときはエクスポート→インポートを使ってください。

---

## 🧩 ブラウザ拡張の使い方

note記事を**見ているページ**から直接記録できます(拡張版はCORSプロキシを使わないため取得が安定します)。

### 使い方(インストール後)

1. note.com の記事ページを開く
2. ツールバーの **「note読書ログ」ボタン** をクリック → ポップアップに現在の記事が自動入力されます
3. ステータス・評価・タグ・感想を付けて **「記録」**
4. **「一覧を開く」** を押すと、Web版と同じ管理画面が別タブで開きます(検索・絞り込み・編集・バックアップ)

> note記事以外のページで開くと「note記事のページで開いてください」と表示されます。
> 拡張のデータはWeb版とは別に保存されます(移行はJSONエクスポート/インポート)。

### インストール

まずビルドします:

```bash
pnpm install
pnpm build:ext
# -> extension-dist/                       (Chrome系で読み込むフォルダ)
# -> dist/note-reading-log-<version>.xpi   (Firefox用)
```

**Chrome / Edge / Brave / Arc**

1. `chrome://extensions` を開く(Edgeは `edge://extensions` 等)
2. 「デベロッパーモード」をON
3. 「パッケージ化されていない拡張機能を読み込む」で `extension-dist/` を選ぶ

**Firefox / Firefox Developer Edition**

- 一時的に試す: `about:debugging#/runtime/this-firefox` →「一時的なアドオンを読み込む」で `extension-dist/manifest.json` を選ぶ(Firefox再起動で消えます)
- 恒久的に入れる: `about:config` で `xpinstall.signatures.required` を `false` にし、`dist/note-reading-log-<version>.xpi` をウィンドウにドラッグ＆ドロップ

---

## 開発

```bash
pnpm install
pnpm dev      # Web版を起動 http://localhost:5290
pnpm test     # Vitest(純粋ロジックのテスト)
pnpm build    # Web版の本番ビルド(dist/)
pnpm build:ext # 拡張のビルド(extension-dist/ と dist/*.xpi)
```

### 構成

- `src/lib/` 純粋ロジック(URL処理・メタ解析・CRUD・絞り込み・インポート整形)— Vitestでテスト
- `src/io/` localStorage保存・CORSプロキシ経由のメタ取得
- `src/ui/` 一覧描画・追加バー・絞り込み・編集モーダル・バックアップ
- `src/main.js` 状態保持と結線
- `extension/` ブラウザ拡張(popup / content script / app.html / manifest)。`src` を再利用
- `scripts/build-ext.mjs` 拡張ビルド(Viteページ + esbuildでcontent.jsをIIFE化 + sharpでアイコン生成 + xpi作成)

### 仕様メモ

- Web版のメタ取得は Vercel のサーバーレス関数 `/api/fetch`(note.com限定・SSRF対策つき)経由で取得します。関数が無い環境(ローカル `pnpm dev` など)では CORSプロキシ → 手動入力へ自動フォールバック。拡張版はページから直接読むため不要です。
- 保存形式: `{ version: 1, articles: [...] }`(エクスポートJSONも同形式)。
- ステータス: あとで読む / 読んでる途中 / 読んだ。
- 拡張は Manifest V3、Chrome系 / Firefox 両対応(`const ext = globalThis.browser ?? globalThis.chrome` でAPI差を吸収)。
