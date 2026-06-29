# note読書ログ ブラウザ拡張化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** note記事閲覧中にポップアップでワンクリック記録できるクロスブラウザ拡張(Chrome系/Firefox, MV3)を、既存Viteアプリの`src`を再利用して追加する。

**Architecture:** content scriptが`parseNoteMetadata`で現在ページから直接メタ抽出(プロキシ不要)。ポップアップ(拡張ページ)が記録、一覧管理は既存アプリを`app.html`として同梱。データは拡張オリジンのlocalStorageを共有。Webアプリ(Vercel)は無改造で維持し、同一`src`から拡張も別ビルド。

**Tech Stack:** Vite(拡張ページ)+ esbuild(content.js IIFE)+ sharp(アイコン生成)+ zip(xpi)。素のJS(ESM)、Vitest。pnpm。

## Global Constraints

- パッケージマネージャ **pnpm**。Web開発ポート5290(既存)。
- Manifest V3。Chrome系 + Firefox 両対応。API差は `const ext = globalThis.browser ?? globalThis.chrome` で吸収。
- アプリ名(manifest name): **note読書ログ**。Firefox gecko id: `note-reading-log@ranzo.project`、strict_min_version `121.0`。
- 拡張ストレージは拡張オリジンの **localStorage**(キー `note-reading-log`、形式 `{version:1, articles:[...]}`)。`src/io/storage.js` は無改造で使う。
- `src/lib`・`src/io`・`src/ui` は無改造。`src/main.js` は storage 同期の1ブロックのみ追記可。
- 拡張ページは `chrome-extension://` から読まれるため、拡張ビルドは **`base: './'`(相対パス)** 必須。content script は **ESM不可 → IIFEバンドル**。
- ユーザー由来文字列をHTMLに挿入する箇所は escapeHtml/escapeAttr でエスケープ(XSS)。
- 既存の `pnpm build`(Vercel)と Vitest を壊さない(回帰なし)。
- コミット末尾に `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`。

---

## File Structure

```
src/main.js               # 変更: storageイベント購読を1ブロック追記
.gitignore                # 変更: extension-dist/ 追加
extension/
  extract.js              # 新規(純粋): extractArticle(html, href) — Vitestでテスト
  extract.test.js         # 新規
  ext.js                  # 新規(glue): browser/chrome ブリッジ + Promiseラッパ
  content.js              # 新規(glue): getArticleメッセージに応答(extract.js使用)
  popup.html / popup.css / popup.js   # 新規: 記録ポップアップ
  app.html                # 新規: 既存index.htmlのパス調整コピー(一覧管理)
  manifest.json           # 新規: MV3
  icons/icon.svg          # 新規: アイコン元データ(PNGはビルド時生成)
vite.config.ext.js        # 新規: 拡張ページビルド(root=extension, base './')
scripts/build-ext.mjs     # 新規: ページビルド+content IIFE+icon生成+manifest配置+xpi
package.json              # 変更: build:ext スクリプト + devDeps(sharp)
README.md                 # 変更: 拡張の入れ方を追記
```

GitHub公開は実装完了・mainマージ後の仕上げ手順(計画タスク外)。

---

## Task 1: main.js storage同期 + .gitignore

**Files:**
- Modify: `src/main.js`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: 既存 `load()`、`renderView()` 等(main.js内)。
- Produces: 別コンテキスト(ポップアップ)からlocalStorageが更新された際の自動再描画。

- [ ] **Step 1: `src/main.js` を読み、末尾付近の構造を確認**

Run: `sed -n '1,80p' src/main.js`
Expected: `state`, `renderView`, `onDataChanged`, 末尾の初期化呼び出し(`onDataChanged()` 等)が見える。

- [ ] **Step 2: storageイベント購読を追記**

`src/main.js` の最終行(初期描画の呼び出し)の直前に、次を追加する(関数 `renderView`/`load`/`state` は既存):

```js
// 他コンテキスト(拡張ポップアップ)や他タブでlocalStorageが変わったら同期
window.addEventListener('storage', (e) => {
  if (e.key === 'note-reading-log') {
    state.articles = load()
    renderView()
  }
})
```

注意: `filterBar.refreshOptions(...)` を併用しているなら、`onDataChanged` ではなく `state.articles = load()` 後に `renderView()` だけ呼ぶ(オプション再構築は任意。最小で `renderView()`)。タグ/著者の選択肢も更新したい場合は既存の `filterBar.refreshOptions(uniqueTags(state.articles), uniqueAuthors(state.articles))` を `renderView()` の前に呼んでよい。

- [ ] **Step 3: `.gitignore` に extension-dist を追加**

`.gitignore` に1行追加:

```
extension-dist/
```

- [ ] **Step 4: 既存テスト・Webビルドが壊れていないことを確認**

Run: `pnpm test`
Expected: PASS(50 tests）。

Run: `pnpm build`
Expected: 成功(dist/ 生成）。

- [ ] **Step 5: コミット**

```bash
git add src/main.js .gitignore
git commit -m "feat: localStorageのstorageイベントで多コンテキスト同期(拡張準備)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: extension/extract.js(純粋・現在ページ→記事メタ)

**Files:**
- Create: `extension/extract.js`
- Create: `extension/extract.test.js`

**Interfaces:**
- Consumes: `src/lib/parseNote.js` の `parseNoteMetadata(html, url)`、`src/lib/url.js` の `normalizeUrl(input)`。
- Produces: `extractArticle(html, href) -> { url, title, author, authorUrl, thumbnail, excerpt, publishedAt }`。`normalizeUrl` が投げたら `url=href` にフォールバック。例外は投げない。

- [ ] **Step 1: 失敗するテストを書く `extension/extract.test.js`**

```js
import { describe, it, expect } from 'vitest'
import { extractArticle } from './extract.js'

const HTML = `<!doctype html><html><head>
  <meta property="og:title" content="拡張テスト記事" />
  <meta property="og:description" content="概要テキスト" />
  <meta property="og:image" content="https://img.example/c.jpg" />
  <script type="application/ld+json">
  { "@type": "Article", "author": { "name": "野崎", "url": "https://note.com/nozaki" }, "datePublished": "2026-06-01T00:00:00Z" }
  </script>
</head><body></body></html>`

describe('extractArticle', () => {
  it('OGP+JSON-LDから記事メタを抽出し、urlを正規化して付与', () => {
    const m = extractArticle(HTML, 'https://note.com/nozaki/n/abc123?utm_source=x#h')
    expect(m.url).toBe('https://note.com/nozaki/n/abc123')
    expect(m.title).toBe('拡張テスト記事')
    expect(m.excerpt).toBe('概要テキスト')
    expect(m.thumbnail).toBe('https://img.example/c.jpg')
    expect(m.author).toBe('野崎')
    expect(m.authorUrl).toBe('https://note.com/nozaki')
    expect(m.publishedAt).toBe('2026-06-01T00:00:00Z')
  })

  it('正規化できないhrefはそのままurlに使う(例外を投げない)', () => {
    const m = extractArticle('<html><head><meta property="og:title" content="T"/></head></html>', 'not a url')
    expect(m.url).toBe('not a url')
    expect(m.title).toBe('T')
  })
})
```

- [ ] **Step 2: 失敗を確認**

Run: `pnpm test extension/extract.test.js`
Expected: FAIL(`extract.js` が無い）。

- [ ] **Step 3: `extension/extract.js` を実装**

```js
import { parseNoteMetadata } from '../src/lib/parseNote.js'
import { normalizeUrl } from '../src/lib/url.js'

// 現在のnote記事ページのHTML+hrefから記事メタを取り出す(プロキシ不要)。
export function extractArticle(html, href) {
  let url
  try {
    url = normalizeUrl(href)
  } catch {
    url = href
  }
  return { url, ...parseNoteMetadata(html, href) }
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `pnpm test extension/extract.test.js`
Expected: PASS。

- [ ] **Step 5: 全テストが緑であることを確認**

Run: `pnpm test`
Expected: PASS(52 tests）。

- [ ] **Step 6: コミット**

```bash
git add extension/extract.js extension/extract.test.js
git commit -m "feat: 現在ページから記事メタ抽出する純粋関数 extractArticle

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: extension/ext.js(ブリッジ)+ content.js(応答)

**Files:**
- Create: `extension/ext.js`
- Create: `extension/content.js`

**Interfaces:**
- Consumes: `extension/extract.js` の `extractArticle`。WebExtension API(`tabs`, `runtime`)。
- Produces:
  - ext.js: `ext`(= browser ?? chrome)、`queryActiveTab(): Promise<tab>`、`sendMessageToTab(tabId, msg): Promise<any>`、`openExtPage(path): Promise<tab>`。
  - content.js: note.com上で `{type:'getArticle'}` メッセージに `extractArticle(...)` の結果を同期応答。

- [ ] **Step 1: `extension/ext.js` を実装**

```js
// Chrome(chrome.*) と Firefox(browser.*)のAPI差を吸収。
// MV3ではcallback省略時にPromiseを返すため、両ブラウザでPromise形に統一できる。
export const ext = globalThis.browser ?? globalThis.chrome

export async function queryActiveTab() {
  const tabs = await ext.tabs.query({ active: true, currentWindow: true })
  return tabs && tabs[0]
}

export function sendMessageToTab(tabId, msg) {
  return ext.tabs.sendMessage(tabId, msg)
}

export function openExtPage(path) {
  return ext.tabs.create({ url: ext.runtime.getURL(path) })
}
```

- [ ] **Step 2: `extension/content.js` を実装**

```js
import { ext } from './ext.js'
import { extractArticle } from './extract.js'

// note.comページに注入され、ポップアップからの問い合わせに現在記事のメタを返す。
ext.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'getArticle') {
    sendResponse(extractArticle(document.documentElement.outerHTML, location.href))
  }
  // 同期応答のため true は返さない
})
```

- [ ] **Step 3: 構文確認(Node構文チェック)**

Run: `node --check extension/ext.js && echo ext-ok`
Expected: `ext-ok`(ESMでもtop-level構文はOK。`node --check`はimport/export構文を許容)。

> 備考: `content.js` は `import` を含むためそのままでは `node --check` がESMとして扱う必要がある。ここでは実バンドル(Task 6 のesbuild IIFE化)で検証する。最低限、明らかな構文崩れが無いことを目視確認する。

- [ ] **Step 4: コミット**

```bash
git add extension/ext.js extension/content.js
git commit -m "feat: WebExtensionブリッジ(ext.js)とcontent script(getArticle応答)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 4: ポップアップ(記録UI)

**Files:**
- Create: `extension/popup.html`
- Create: `extension/popup.css`
- Create: `extension/popup.js`

**Interfaces:**
- Consumes: `extension/ext.js`(`queryActiveTab`/`sendMessageToTab`/`openExtPage`)、`src/io/storage.js`(`load`/`save`)、`src/lib/store.js`(`addArticle`)、`src/lib/url.js`(`idFromUrl`)、`src/ui/render.js`(`escapeHtml`/`escapeAttr`)。
- Produces: ツールバーaction用ポップアップ。現在note記事の記録、重複検知、「一覧を開く」、非note時フォールバック。

- [ ] **Step 1: `extension/popup.html` を作成**

```html
<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <link rel="stylesheet" href="./popup.css" />
  </head>
  <body>
    <div id="root" class="popup">
      <div id="status-line" class="status-line">読み込み中…</div>
      <div id="form-area" hidden></div>
      <div class="footer">
        <button id="open-list" type="button">一覧を開く</button>
      </div>
    </div>
    <script type="module" src="./popup.js"></script>
  </body>
</html>
```

- [ ] **Step 2: `extension/popup.css` を作成**

```css
:root { --accent: #2cb696; --line: #e5e5e5; --muted: #777; }
* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; color: #222; }
.popup { width: 320px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.status-line { font-size: 13px; color: var(--muted); }
.status-line.error { color: #c0392b; }
.pf { display: flex; flex-direction: column; gap: 8px; }
.pf label { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: #444; }
.pf input, .pf select, .pf textarea { padding: 6px 8px; border: 1px solid var(--line); border-radius: 6px; font: inherit; }
.pf .row { display: flex; gap: 8px; }
.pf .row label { flex: 1; }
.pf .thumb { width: 100%; max-height: 120px; object-fit: cover; border-radius: 6px; }
.actions { display: flex; gap: 8px; }
.save { background: var(--accent); color: #fff; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; }
.footer { border-top: 1px solid var(--line); padding-top: 8px; }
.footer button, .actions button { cursor: pointer; }
#open-list { background: #fff; border: 1px solid var(--line); padding: 6px 12px; border-radius: 6px; }
.done { color: var(--accent); font-size: 13px; }
```

- [ ] **Step 3: `extension/popup.js` を作成**

```js
import { queryActiveTab, sendMessageToTab, openExtPage } from './ext.js'
import { load, save } from '../src/io/storage.js'
import { addArticle } from '../src/lib/store.js'
import { idFromUrl } from '../src/lib/url.js'
import { escapeHtml, escapeAttr } from '../src/ui/render.js'

const statusLine = document.getElementById('status-line')
const formArea = document.getElementById('form-area')
document.getElementById('open-list').addEventListener('click', () => {
  openExtPage('app.html')
  window.close()
})

init()

async function init() {
  let meta
  try {
    const tab = await queryActiveTab()
    meta = await sendMessageToTab(tab.id, { type: 'getArticle' })
  } catch {
    meta = null
  }
  if (!meta || !meta.url) {
    statusLine.textContent = 'note記事のページで開いてください。'
    statusLine.classList.add('error')
    return
  }
  showForm(meta)
}

function showForm(meta) {
  statusLine.textContent = 'この記事を記録'
  formArea.hidden = false
  formArea.innerHTML = `
    <div class="pf">
      ${meta.thumbnail ? `<img class="thumb" src="${escapeAttr(meta.thumbnail)}" alt="" />` : ''}
      <label>タイトル<input name="title" value="${escapeAttr(meta.title || '')}" /></label>
      <label>著者<input name="author" value="${escapeAttr(meta.author || '')}" /></label>
      <div class="row">
        <label>ステータス
          <select name="status">
            <option value="toread">あとで読む</option>
            <option value="reading">読んでる途中</option>
            <option value="read">読んだ</option>
          </select>
        </label>
        <label>評価
          <select name="rating">
            ${[0, 1, 2, 3, 4, 5].map((n) => `<option value="${n}">${n === 0 ? '未評価' : '★'.repeat(n)}</option>`).join('')}
          </select>
        </label>
      </div>
      <label>タグ(カンマ区切り)<input name="tags" placeholder="tech, あとで読む" /></label>
      <label>感想<textarea name="memo" rows="2"></textarea></label>
      <div class="actions">
        <button class="save" type="button">記録</button>
      </div>
    </div>`

  formArea.querySelector('.save').addEventListener('click', () => saveRecord(meta))
}

function saveRecord(meta) {
  const get = (n) => formArea.querySelector(`[name="${n}"]`).value
  const status = get('status')
  const now = Date.now()
  const record = {
    id: idFromUrl(meta.url),
    url: meta.url,
    title: get('title').trim(),
    author: get('author').trim(),
    authorUrl: meta.authorUrl || null,
    thumbnail: meta.thumbnail || null,
    excerpt: meta.excerpt || '',
    publishedAt: meta.publishedAt || null,
    status,
    rating: Number(get('rating')) || 0,
    tags: get('tags').split(',').map((t) => t.trim()).filter(Boolean),
    memo: get('memo').trim(),
    addedAt: now,
    readAt: status === 'read' ? now : null,
  }
  const { articles, duplicateId } = addArticle(load(), record)
  if (duplicateId) {
    statusLine.textContent = 'この記事はすでに登録済みです。'
    return
  }
  save(articles)
  formArea.hidden = true
  statusLine.textContent = ''
  statusLine.classList.remove('error')
  const done = document.createElement('div')
  done.className = 'done'
  done.textContent = '記録しました ✓'
  statusLine.replaceWith(done)
}
```

- [ ] **Step 4: 構文確認**

Run: `node --check extension/popup.js && echo popup-ok`
Expected: `popup-ok`(ESM構文OK)。

- [ ] **Step 5: コミット**

```bash
git add extension/popup.html extension/popup.css extension/popup.js
git commit -m "feat: 記録ポップアップ(現在記事の取得→保存/重複/一覧を開く)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 5: app.html + manifest.json + アイコン元データ

**Files:**
- Create: `extension/app.html`
- Create: `extension/manifest.json`
- Create: `extension/icons/icon.svg`

**Interfaces:**
- Consumes: 既存 `index.html` の本体、`src/main.js`、`styles.css`。
- Produces: 拡張の一覧ページ(app.html)、MV3マニフェスト、アイコン元SVG。

- [ ] **Step 1: `extension/app.html` を作成(index.htmlのパス調整版)**

`index.html` を `extension/app.html` にコピーし、2つの絶対パスを相対に変える:

```bash
cp index.html extension/app.html
sed -i '' 's#href="/styles.css"#href="../styles.css"#' extension/app.html
sed -i '' 's#src="/src/main.js"#src="../src/main.js"#' extension/app.html
```

確認:

Run: `grep -nE '(\.\./styles\.css|\.\./src/main\.js)' extension/app.html`
Expected: 2行ヒット(両方 `../` 形式になっている)。

- [ ] **Step 2: `extension/manifest.json` を作成**

```json
{
  "manifest_version": 3,
  "name": "note読書ログ",
  "version": "0.1.0",
  "description": "note記事の読書記録。閲覧中の記事をワンクリックで記録・管理。",
  "permissions": ["tabs"],
  "host_permissions": ["*://note.com/*"],
  "action": {
    "default_popup": "popup.html",
    "default_title": "note読書ログに記録"
  },
  "content_scripts": [
    {
      "matches": ["*://note.com/*"],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ],
  "icons": {
    "16": "icons/icon-16.png",
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png"
  },
  "browser_specific_settings": {
    "gecko": {
      "id": "note-reading-log@ranzo.project",
      "strict_min_version": "121.0"
    }
  }
}
```

- [ ] **Step 3: manifestがJSONとして妥当か確認**

Run: `node -e "JSON.parse(require('fs').readFileSync('extension/manifest.json','utf8')); console.log('manifest-ok')"`
Expected: `manifest-ok`。

- [ ] **Step 4: `extension/icons/icon.svg` を作成(テーマ色のブック風)**

```bash
mkdir -p extension/icons
```

`extension/icons/icon.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="28" fill="#2cb696"/>
  <rect x="34" y="30" width="60" height="68" rx="6" fill="#ffffff"/>
  <rect x="34" y="30" width="14" height="68" rx="6" fill="#d6efe7"/>
  <rect x="56" y="46" width="30" height="6" rx="3" fill="#2cb696"/>
  <rect x="56" y="60" width="30" height="6" rx="3" fill="#9ad7c8"/>
  <rect x="56" y="74" width="22" height="6" rx="3" fill="#9ad7c8"/>
</svg>
```

- [ ] **Step 5: コミット**

```bash
git add extension/app.html extension/manifest.json extension/icons/icon.svg
git commit -m "feat: 拡張の一覧ページ(app.html)・MV3 manifest・アイコンSVG

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 6: 拡張ビルドパイプライン

**Files:**
- Create: `vite.config.ext.js`
- Create: `scripts/build-ext.mjs`
- Modify: `package.json`(`build:ext` スクリプト + devDependency `sharp`)

**Interfaces:**
- Consumes: `extension/popup.html`・`extension/app.html`(Viteページビルド)、`extension/content.js`(esbuild IIFE)、`extension/manifest.json`、`extension/icons/icon.svg`。
- Produces: `extension-dist/`(manifest.json, popup.html, app.html, content.js[IIFE], icons/icon-{16,48,128}.png, assets/*)と `dist/note-reading-log-<version>.xpi`。

- [ ] **Step 1: sharp を devDependency に追加**

Run: `pnpm add -D sharp`
Expected: 追加成功(`sharp` が devDependencies に入る)。

- [ ] **Step 2: `vite.config.ext.js` を作成**

```js
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

const root = resolve(process.cwd(), 'extension')

export default defineConfig({
  root,
  base: './',
  build: {
    outDir: resolve(process.cwd(), 'extension-dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(root, 'popup.html'),
        app: resolve(root, 'app.html'),
      },
    },
  },
})
```

- [ ] **Step 3: `scripts/build-ext.mjs` を作成**

```js
import { build as viteBuild } from 'vite'
import { build as esbuild } from 'esbuild'
import sharp from 'sharp'
import { readFileSync, mkdirSync, copyFileSync, rmSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

const OUT = resolve('extension-dist')

// 1. 拡張ページ(popup.html, app.html)をESMビルド
await viteBuild({ configFile: resolve('vite.config.ext.js') })

// 2. content.js を IIFE 単体バンドル(content scriptはESM不可)
await esbuild({
  entryPoints: [resolve('extension/content.js')],
  bundle: true,
  format: 'iife',
  outfile: resolve(OUT, 'content.js'),
  target: ['chrome100', 'firefox109'],
  legalComments: 'none',
})

// 3. アイコン生成(SVG -> PNG)
mkdirSync(resolve(OUT, 'icons'), { recursive: true })
const svg = readFileSync(resolve('extension/icons/icon.svg'))
for (const size of [16, 48, 128]) {
  await sharp(svg).resize(size, size).png().toFile(resolve(OUT, `icons/icon-${size}.png`))
}

// 4. manifest をコピー
copyFileSync(resolve('extension/manifest.json'), resolve(OUT, 'manifest.json'))

// 5. xpi(zip)を作成
const manifest = JSON.parse(readFileSync(resolve('extension/manifest.json'), 'utf8'))
mkdirSync(resolve('dist'), { recursive: true })
const xpi = resolve('dist', `note-reading-log-${manifest.version}.xpi`)
if (existsSync(xpi)) rmSync(xpi)
execFileSync('zip', ['-r', '-X', '-FS', xpi, '.'], { cwd: OUT, stdio: 'inherit' })

console.log('build:ext done ->', OUT, 'and', xpi)
```

- [ ] **Step 4: `package.json` に `build:ext` を追加**

`scripts` に追加(既存の build の隣):

```json
"build:ext": "node scripts/build-ext.mjs",
```

- [ ] **Step 5: 拡張ビルドを実行**

Run: `pnpm build:ext`
Expected: エラーなく完了。`build:ext done -> .../extension-dist and .../dist/note-reading-log-0.1.0.xpi`。

- [ ] **Step 6: 出力物を検証**

Run: `ls -1 extension-dist extension-dist/icons && echo "---" && ls -1 dist/*.xpi`
Expected: `extension-dist` に `manifest.json`, `popup.html`, `app.html`, `content.js`, `icons/`, `assets/`。`icons/` に `icon-16.png icon-48.png icon-128.png`。`dist/note-reading-log-0.1.0.xpi` が存在。

- [ ] **Step 7: content.js が IIFE(top-levelに import/export 無し)であることを確認**

Run: `grep -nE '^(import|export)[ {]' extension-dist/content.js && echo "HAS_ESM" || echo "IIFE-ok"`
Expected: `IIFE-ok`(top-levelの import/export が無い)。

- [ ] **Step 8: 配布manifestが妥当か確認**

Run: `node -e "const m=require('./extension-dist/manifest.json'); if(m.manifest_version!==3||!m.action.default_popup||!m.content_scripts.length) throw new Error('bad'); console.log('dist-manifest-ok')"`
Expected: `dist-manifest-ok`。

- [ ] **Step 9: コミット**

```bash
git add vite.config.ext.js scripts/build-ext.mjs package.json pnpm-lock.yaml
git commit -m "feat: 拡張ビルド(Viteページ+esbuild IIFE+sharpアイコン+xpi)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 7: README追記 + 最終検証

**Files:**
- Modify: `README.md`

**Interfaces:**
- Consumes: 全タスクの成果物。
- Produces: 拡張の入れ方を含むREADME、回帰なしの最終確認。

- [ ] **Step 1: `README.md` に拡張セクションを追記**

`README.md` の末尾に追加:

```markdown
## ブラウザ拡張(Chrome系 / Firefox)

note記事を見ているときに、ツールバーのボタン→ポップアップでワンクリック記録できます(拡張版はCORSプロキシ不要)。一覧管理は「一覧を開く」から別タブで開きます。

### ビルド

```bash
pnpm build:ext
# -> extension-dist/ (Chrome系の「パッケージ化されていない拡張機能を読み込む」で読み込む)
# -> dist/note-reading-log-<version>.xpi (Firefox用)
```

### 入れ方(Chrome / Edge / Brave / Arc)

1. `chrome://extensions` を開く（Edgeは `edge://extensions` 等）
2. 「デベロッパーモード」をON
3. 「パッケージ化されていない拡張機能を読み込む」で `extension-dist/` を選ぶ

### 入れ方(Firefox / Firefox Developer Edition)

- 一時的に試す: `about:debugging#/runtime/this-firefox` →「一時的なアドオンを読み込む」で `extension-dist/manifest.json` を選ぶ（再起動で消える）
- 恒久: `about:config` で `xpinstall.signatures.required` を `false` にし、`dist/note-reading-log-<version>.xpi` をドラッグ＆ドロップ

### データ

拡張のデータは拡張オリジンのローカル保存で、Web版(Vercel)とは独立します。移行は一覧画面のJSONエクスポート/インポートで行えます。
```

- [ ] **Step 2: 既存テスト(回帰なし)を確認**

Run: `pnpm test`
Expected: PASS(52 tests）。

- [ ] **Step 3: Webビルド(回帰なし)を確認**

Run: `pnpm build`
Expected: 成功(dist/ 生成）。

- [ ] **Step 4: 拡張ビルドを最終確認**

Run: `pnpm build:ext`
Expected: 成功（extension-dist + xpi 生成）。

- [ ] **Step 5: コミット**

```bash
git add README.md
git commit -m "docs: READMEに拡張の入れ方を追記

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review チェック結果

- **Spec coverage:** §5.1 content(T3)・§5.2 popup(T4)・§5.3 app.html+main.js同期(T1,T5)・§5.4 ext.js(T3)・§5.5 manifest(T5)・§6 storage(既存storage.js+T1同期)・§7 build(T6, base './'+IIFE+sharp+xpi)・§9テスト(extract=T2, ビルド検証=T6)・§10受け入れ(T6,T7)・§11 GitHub(マージ後の仕上げ手順)。
- **Placeholder scan:** 各stepに実コード/実コマンド。`<version>`はmanifestから解決する実値プレースホルダ。
- **Type consistency:** `extractArticle(html,href)->{url,...}`(T2)をcontent(T3)/popup(T4)が使用。record形状はデータモデル準拠で`addArticle`(既存)に渡す。`ext`/`queryActiveTab`/`sendMessageToTab`/`openExtPage`(T3)をpopup(T4)が使用。manifestのcontent.js/popup.html/icons参照(T5)をビルド(T6)が満たす。
- **実機QA限界:** 拡張のロード実行はサンドボックス不可。T6/T7はビルド成果物の妥当性まで。実機確認はユーザー(READMEに手順)。
