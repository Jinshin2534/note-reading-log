# note読書ログ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** note.comで読んだ記事をURL貼付で取り込み、ステータス・評価・タグ・感想を付けて管理できる静的Webアプリを作る。

**Architecture:** Vite + 素のJS。純粋ロジック(`src/lib/`)を副作用なしで実装しVitestでテスト、I/O(`src/io/`:localStorage・corsproxy fetch)とUI(`src/ui/`)は薄く分離。状態の真実の源は `main.js` が持つ単一の `articles` 配列で、変更のたびにlocalStorageへ保存して再描画する。

**Tech Stack:** Vite, 素のJS(ESM), CSS, Vitest(+jsdom), pnpm。外部ランタイム依存なし。メタ取得は corsproxy.io 経由。

## Global Constraints

- パッケージマネージャは **pnpm**。
- 開発ポートは **5290**(`pnpm dev` / `pnpm preview`)。
- フレームワークなし(React等を入れない)。素のJS(ESM)+ CSS のみ。
- `src/lib/` は副作用・I/O禁止。現在時刻は引数 `now` で受け取る(`Date.now()` を直接呼ばない)。
- localStorage キーは `note-reading-log`。保存形式は `{ version: 1, articles: [...] }`。
- ステータス値は `'toread' | 'reading' | 'read'`、表示名は `あとで読む / 読んでる途中 / 読んだ`。
- 評価 `rating` は 0–5 の整数(0=未評価)。
- テスト対象は `src/lib/` と `src/io/storage.js`。`src/io/fetchNote.js` と `src/ui/` は単体テスト対象外(dev serverで手動確認)。
- ユーザー入力を失わない:取得失敗時は手動入力フォームへフォールバック。
- コミットは小さく頻繁に。各コミットの末尾に `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>` を付ける。

---

## File Structure

```
note-reading-log/
  package.json
  vite.config.js          # serverポート + vitest設定(jsdom)
  index.html
  styles.css
  README.md
  src/
    main.js               # 起動・状態保持・各UI結線
    lib/
      url.js              # normalizeUrl / idFromUrl / isNoteUrl
      url.test.js
      parseNote.js        # parseNoteMetadata(html, url)
      parseNote.test.js
      store.js            # addArticle / updateArticle / removeArticle / setStatus
      store.test.js
      filter.js           # filterAndSort / uniqueTags / uniqueAuthors
      filter.test.js
    io/
      storage.js          # load / save (localStorage)
      storage.test.js
      fetchNote.js        # fetchArticleHtml (corsproxy)
    ui/
      render.js           # renderStats / renderGrid / escapeHtml / escapeAttr / highlightCard
      addBar.js           # initAddBar (取得→プレビュー→追加 / 手動フォールバック)
      filterBar.js        # initFilterBar
      editModal.js        # openEditModal
      backup.js           # initBackup (JSON入出力)
```

---

## Task 1: プロジェクト雛形(Vite + Vitest + pnpm)

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `styles.css`, `src/main.js`, `src/sanity.test.js`

**Interfaces:**
- Consumes: なし
- Produces: `pnpm dev`(port 5290)で空ページが表示でき、`pnpm test` がgreenになる土台。

- [ ] **Step 1: `package.json` を作成**

```json
{
  "name": "note-reading-log",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite --port 5290",
    "build": "vite build",
    "preview": "vite preview --port 5290",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "vite": "^5.4.0",
    "vitest": "^2.1.0",
    "jsdom": "^25.0.0"
  }
}
```

- [ ] **Step 2: `vite.config.js` を作成**

```js
import { defineConfig } from 'vitest/config'

export default defineConfig({
  server: { port: 5290 },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.js'],
  },
})
```

- [ ] **Step 3: `index.html` を作成(全UIの骨格)**

```html
<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>note読書ログ</title>
    <link rel="stylesheet" href="/styles.css" />
  </head>
  <body>
    <header class="app-header">
      <h1>note読書ログ</h1>
      <div id="stats" class="stats"></div>
      <div class="backup-actions">
        <button id="export-btn" type="button">エクスポート</button>
        <label class="import-label">インポート
          <input id="import-input" type="file" accept="application/json" hidden />
        </label>
      </div>
    </header>

    <section class="add-bar">
      <input id="url-input" type="url" placeholder="note記事のURLを貼り付け" />
      <button id="fetch-btn" type="button">取得</button>
    </section>
    <div id="add-preview" class="add-preview" hidden></div>

    <section id="filter-bar" class="filter-bar"></section>

    <main id="grid" class="grid"></main>

    <div id="modal-root"></div>

    <script type="module" src="/src/main.js"></script>
  </body>
</html>
```

- [ ] **Step 4: `styles.css` を作成(最小スタイル。Task 7で拡充)**

```css
:root { --accent: #2cb696; --bg: #fafafa; --card: #fff; --line: #e5e5e5; --muted: #777; }
* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; background: var(--bg); color: #222; }
.app-header { display: flex; align-items: center; gap: 16px; padding: 12px 20px; background: #fff; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
.app-header h1 { font-size: 18px; margin: 0; }
.stats { color: var(--muted); font-size: 13px; }
.backup-actions { margin-left: auto; display: flex; gap: 8px; }
button { cursor: pointer; }
```

- [ ] **Step 5: `src/main.js` を作成(スタブ)**

```js
console.log('note読書ログ: 起動')
```

- [ ] **Step 6: `src/sanity.test.js` を作成(ハーネス検証用、Task 2で削除)**

```js
import { describe, it, expect } from 'vitest'

describe('sanity', () => {
  it('vitest が動く', () => {
    expect(1 + 1).toBe(2)
  })
})
```

- [ ] **Step 7: 依存をインストール**

Run: `pnpm install`
Expected: `node_modules/` が作られエラーなく完了。

- [ ] **Step 8: テストが通ることを確認**

Run: `pnpm test`
Expected: PASS(`sanity > vitest が動く` 1件 green)。

- [ ] **Step 9: dev serverが起動することを確認**

Run: `pnpm dev`(起動確認後 Ctrl-C)
Expected: `http://localhost:5290` で空ページ、コンソールに「note読書ログ: 起動」。

- [ ] **Step 10: コミット**

```bash
git add -A
git commit -m "chore: Vite+Vitest雛形とindex.html骨格を追加

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: `lib/url.js`(URL正規化・ID導出・note判定)

**Files:**
- Create: `src/lib/url.js`, `src/lib/url.test.js`
- Delete: `src/sanity.test.js`

**Interfaces:**
- Consumes: なし
- Produces:
  - `normalizeUrl(input: string): string` — trim・hash/query除去・末尾スラッシュ除去。不正URLは例外。
  - `isNoteUrl(url: string): boolean` — host が `note.com` または `*.note.com`。
  - `idFromUrl(url: string): string` — `/n/{id}` を優先、無ければ host+path をサニタイズ。

- [ ] **Step 1: 不要になったsanityテストを削除**

```bash
git rm src/sanity.test.js
```

- [ ] **Step 2: 失敗するテストを書く `src/lib/url.test.js`**

```js
import { describe, it, expect } from 'vitest'
import { normalizeUrl, isNoteUrl, idFromUrl } from './url.js'

describe('normalizeUrl', () => {
  it('query/hash/末尾スラッシュを除去する', () => {
    expect(normalizeUrl('https://note.com/foo/n/abc123/?utm_source=x#sec')).toBe('https://note.com/foo/n/abc123')
  })
  it('前後の空白を除去する', () => {
    expect(normalizeUrl('  https://note.com/foo  ')).toBe('https://note.com/foo')
  })
  it('不正URLは例外', () => {
    expect(() => normalizeUrl('not a url')).toThrow()
  })
})

describe('isNoteUrl', () => {
  it('note.com を真と判定', () => {
    expect(isNoteUrl('https://note.com/foo/n/abc')).toBe(true)
  })
  it('サブドメインも真', () => {
    expect(isNoteUrl('https://example.note.com/x')).toBe(true)
  })
  it('他ドメインは偽', () => {
    expect(isNoteUrl('https://example.com/foo')).toBe(false)
  })
  it('不正文字列は偽', () => {
    expect(isNoteUrl('xxx')).toBe(false)
  })
})

describe('idFromUrl', () => {
  it('/n/{id} を抽出', () => {
    expect(idFromUrl('https://note.com/foo/n/abc123')).toBe('abc123')
  })
  it('/n/ が無ければ host+path をサニタイズ', () => {
    expect(idFromUrl('https://note.com/foo/bar')).toBe('note-com-foo-bar')
  })
})
```

- [ ] **Step 3: 失敗を確認**

Run: `pnpm test src/lib/url.test.js`
Expected: FAIL(`url.js` が存在しない)。

- [ ] **Step 4: `src/lib/url.js` を実装**

```js
export function normalizeUrl(input) {
  const u = new URL(String(input).trim())
  u.hash = ''
  u.search = ''
  if (u.pathname.length > 1 && u.pathname.endsWith('/')) {
    u.pathname = u.pathname.replace(/\/+$/, '')
  }
  return u.toString()
}

export function isNoteUrl(url) {
  try {
    const host = new URL(url).hostname
    return host === 'note.com' || host.endsWith('.note.com')
  } catch {
    return false
  }
}

export function idFromUrl(url) {
  const u = new URL(url)
  const m = u.pathname.match(/\/n\/([A-Za-z0-9]+)/)
  if (m) return m[1]
  return (u.hostname + u.pathname)
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
```

- [ ] **Step 5: テストが通ることを確認**

Run: `pnpm test src/lib/url.test.js`
Expected: PASS(全ケース green)。

- [ ] **Step 6: コミット**

```bash
git add -A
git commit -m "feat: URL正規化・ID導出・note判定(lib/url)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: `lib/parseNote.js`(OGP + JSON-LD 解析)

**Files:**
- Create: `src/lib/parseNote.js`, `src/lib/parseNote.test.js`

**Interfaces:**
- Consumes: グローバル `DOMParser`(ブラウザ標準 / vitestのjsdom環境)。
- Produces:
  - `parseNoteMetadata(html: string, url: string): { title, author, authorUrl, thumbnail, excerpt, publishedAt }`
  - 取得不可項目は空文字 or null。例外は投げず部分結果を返す。

- [ ] **Step 1: 失敗するテストを書く `src/lib/parseNote.test.js`**

```js
import { describe, it, expect } from 'vitest'
import { parseNoteMetadata } from './parseNote.js'

const FULL = `<!doctype html><html><head>
  <meta property="og:title" content="テスト記事タイトル" />
  <meta property="og:description" content="これは概要です" />
  <meta property="og:image" content="https://img.example/cover.jpg" />
  <script type="application/ld+json">
  { "@type": "Article", "author": { "name": "山田太郎", "url": "https://note.com/yamada" }, "datePublished": "2026-01-02T03:04:05Z" }
  </script>
</head><body></body></html>`

describe('parseNoteMetadata', () => {
  it('OGPとJSON-LDから各項目を抽出', () => {
    const m = parseNoteMetadata(FULL, 'https://note.com/yamada/n/abc')
    expect(m.title).toBe('テスト記事タイトル')
    expect(m.excerpt).toBe('これは概要です')
    expect(m.thumbnail).toBe('https://img.example/cover.jpg')
    expect(m.author).toBe('山田太郎')
    expect(m.authorUrl).toBe('https://note.com/yamada')
    expect(m.publishedAt).toBe('2026-01-02T03:04:05Z')
  })

  it('JSON-LDが無ければURLから著者を補完', () => {
    const html = `<html><head><meta property="og:title" content="T" /></head></html>`
    const m = parseNoteMetadata(html, 'https://note.com/hanako/n/xyz')
    expect(m.title).toBe('T')
    expect(m.author).toBe('hanako')
    expect(m.authorUrl).toBe('https://note.com/hanako')
    expect(m.thumbnail).toBeNull()
    expect(m.publishedAt).toBeNull()
  })

  it('壊れたJSON-LDでも例外を投げない', () => {
    const html = `<html><head><meta property="og:title" content="T" /><script type="application/ld+json">{bad json}</script></head></html>`
    expect(() => parseNoteMetadata(html, 'https://note.com/u/n/1')).not.toThrow()
  })
})
```

- [ ] **Step 2: 失敗を確認**

Run: `pnpm test src/lib/parseNote.test.js`
Expected: FAIL(`parseNote.js` が無い)。

- [ ] **Step 3: `src/lib/parseNote.js` を実装**

```js
export function parseNoteMetadata(html, url) {
  const doc = new DOMParser().parseFromString(html, 'text/html')

  const meta = (key) =>
    doc.querySelector(`meta[property="${key}"]`)?.getAttribute('content') ||
    doc.querySelector(`meta[name="${key}"]`)?.getAttribute('content') ||
    ''

  const title = meta('og:title') || doc.querySelector('title')?.textContent?.trim() || ''
  const excerpt = meta('og:description')
  const thumbnail = meta('og:image') || null

  let author = ''
  let authorUrl = null
  let publishedAt = null

  for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse(s.textContent)
      const nodes = Array.isArray(data) ? data : data['@graph'] || [data]
      for (const node of nodes) {
        if (node && node.author) {
          const a = Array.isArray(node.author) ? node.author[0] : node.author
          author = author || a?.name || ''
          authorUrl = authorUrl || a?.url || null
        }
        if (node && node.datePublished) publishedAt = publishedAt || node.datePublished
      }
    } catch {
      // 壊れたJSON-LDは無視
    }
  }

  if ((!author || !authorUrl) && url) {
    try {
      const u = new URL(url)
      const first = u.pathname.split('/').filter(Boolean)[0]
      if (first) {
        author = author || first
        authorUrl = authorUrl || `${u.origin}/${first}`
      }
    } catch {
      // URL不正は無視
    }
  }

  return { title, author, authorUrl, thumbnail, excerpt, publishedAt }
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `pnpm test src/lib/parseNote.test.js`
Expected: PASS。

- [ ] **Step 5: コミット**

```bash
git add -A
git commit -m "feat: note記事メタ解析(lib/parseNote)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 4: `lib/store.js`(記事配列の純粋CRUD)

**Files:**
- Create: `src/lib/store.js`, `src/lib/store.test.js`

**Interfaces:**
- Consumes: なし
- Produces:
  - `addArticle(articles, record): { articles, duplicateId }` — URL/ID重複時は追加せず `duplicateId` に既存ID、成功時 `null`。
  - `updateArticle(articles, id, patch, now): articles` — 該当を更新。`status` が `read` へ変化したら `readAt = now`。
  - `removeArticle(articles, id): articles`
  - `setStatus(articles, id, status, now): articles`

- [ ] **Step 1: 失敗するテストを書く `src/lib/store.test.js`**

```js
import { describe, it, expect } from 'vitest'
import { addArticle, updateArticle, removeArticle, setStatus } from './store.js'

const base = (over = {}) => ({
  id: 'a1', url: 'https://note.com/u/n/a1', title: 'T', author: 'U',
  authorUrl: null, thumbnail: null, excerpt: '', publishedAt: null,
  status: 'toread', rating: 0, tags: [], memo: '', addedAt: 1, readAt: null, ...over,
})

describe('addArticle', () => {
  it('新規追加で duplicateId は null', () => {
    const r = addArticle([], base())
    expect(r.articles).toHaveLength(1)
    expect(r.duplicateId).toBeNull()
  })
  it('URL重複は追加せず duplicateId を返す', () => {
    const existing = [base()]
    const r = addArticle(existing, base({ id: 'a2' }))
    expect(r.articles).toHaveLength(1)
    expect(r.duplicateId).toBe('a1')
  })
})

describe('updateArticle', () => {
  it('patchを反映し元配列を変更しない', () => {
    const arr = [base()]
    const out = updateArticle(arr, 'a1', { rating: 5 }, 100)
    expect(out[0].rating).toBe(5)
    expect(arr[0].rating).toBe(0)
  })
  it('read化で readAt をnowにセット', () => {
    const out = updateArticle([base()], 'a1', { status: 'read' }, 999)
    expect(out[0].status).toBe('read')
    expect(out[0].readAt).toBe(999)
  })
  it('既にreadなら readAt を上書きしない', () => {
    const out = updateArticle([base({ status: 'read', readAt: 1 })], 'a1', { memo: 'x' }, 999)
    expect(out[0].readAt).toBe(1)
  })
})

describe('removeArticle', () => {
  it('該当を削除', () => {
    expect(removeArticle([base()], 'a1')).toHaveLength(0)
  })
})

describe('setStatus', () => {
  it('statusを変更しreadAtを更新', () => {
    const out = setStatus([base()], 'a1', 'read', 7)
    expect(out[0].status).toBe('read')
    expect(out[0].readAt).toBe(7)
  })
})
```

- [ ] **Step 2: 失敗を確認**

Run: `pnpm test src/lib/store.test.js`
Expected: FAIL。

- [ ] **Step 3: `src/lib/store.js` を実装**

```js
export function addArticle(articles, record) {
  const existing = articles.find((a) => a.url === record.url || a.id === record.id)
  if (existing) return { articles, duplicateId: existing.id }
  return { articles: [...articles, record], duplicateId: null }
}

export function updateArticle(articles, id, patch, now) {
  return articles.map((a) => {
    if (a.id !== id) return a
    const next = { ...a, ...patch }
    if (patch.status === 'read' && a.status !== 'read') next.readAt = now
    return next
  })
}

export function removeArticle(articles, id) {
  return articles.filter((a) => a.id !== id)
}

export function setStatus(articles, id, status, now) {
  return updateArticle(articles, id, { status }, now)
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `pnpm test src/lib/store.test.js`
Expected: PASS。

- [ ] **Step 5: コミット**

```bash
git add -A
git commit -m "feat: 記事配列の純粋CRUD(lib/store)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 5: `lib/filter.js`(検索・絞り込み・並び替え + 一覧抽出)

**Files:**
- Create: `src/lib/filter.js`, `src/lib/filter.test.js`

**Interfaces:**
- Consumes: なし
- Produces:
  - `filterAndSort(articles, { keyword, status, tag, author, sortBy }): articles`
    - `keyword`: title/author/memo/tags を部分一致(大小無視)。
    - `status`: `'all' | 'toread' | 'reading' | 'read'`。
    - `tag` / `author`: 完全一致(空なら無視)。
    - `sortBy`: `'added'`(既定, addedAt降順)/ `'read'`(readAt降順)/ `'rating'`(rating降順)。
    - 元配列は変更しない。
  - `uniqueTags(articles): string[]` — 昇順ユニーク。
  - `uniqueAuthors(articles): string[]` — 昇順ユニーク(空著者は除外)。

- [ ] **Step 1: 失敗するテストを書く `src/lib/filter.test.js`**

```js
import { describe, it, expect } from 'vitest'
import { filterAndSort, uniqueTags, uniqueAuthors } from './filter.js'

const a = (over) => ({
  id: '', url: '', title: '', author: '', tags: [], memo: '',
  status: 'toread', rating: 0, addedAt: 0, readAt: null, ...over,
})

const data = [
  a({ id: '1', title: 'Rust入門', author: 'A', tags: ['tech'], status: 'read', rating: 5, addedAt: 10, readAt: 100 }),
  a({ id: '2', title: '料理メモ', author: 'B', tags: ['life'], status: 'toread', rating: 0, addedAt: 20, readAt: null }),
  a({ id: '3', title: 'Go入門', author: 'A', tags: ['tech'], status: 'reading', rating: 3, addedAt: 30, readAt: null }),
]

describe('filterAndSort', () => {
  it('既定はaddedAt降順', () => {
    expect(filterAndSort(data, {}).map((x) => x.id)).toEqual(['3', '2', '1'])
  })
  it('keywordはタイトル等を部分一致', () => {
    expect(filterAndSort(data, { keyword: '入門' }).map((x) => x.id)).toEqual(['3', '1'])
  })
  it('statusで絞り込み', () => {
    expect(filterAndSort(data, { status: 'read' }).map((x) => x.id)).toEqual(['1'])
  })
  it('tagで絞り込み', () => {
    expect(filterAndSort(data, { tag: 'tech' }).map((x) => x.id)).toEqual(['3', '1'])
  })
  it('authorで絞り込み', () => {
    expect(filterAndSort(data, { author: 'A' }).map((x) => x.id)).toEqual(['3', '1'])
  })
  it('sortBy=ratingは評価降順', () => {
    expect(filterAndSort(data, { sortBy: 'rating' }).map((x) => x.id)).toEqual(['1', '3', '2'])
  })
  it('sortBy=readは読了日降順', () => {
    expect(filterAndSort(data, { sortBy: 'read' }).map((x) => x.id)[0]).toBe('1')
  })
  it('元配列を変更しない', () => {
    const copy = [...data]
    filterAndSort(data, { sortBy: 'rating' })
    expect(data).toEqual(copy)
  })
})

describe('uniqueTags / uniqueAuthors', () => {
  it('タグを昇順ユニーク', () => {
    expect(uniqueTags(data)).toEqual(['life', 'tech'])
  })
  it('著者を昇順ユニーク', () => {
    expect(uniqueAuthors(data)).toEqual(['A', 'B'])
  })
})
```

- [ ] **Step 2: 失敗を確認**

Run: `pnpm test src/lib/filter.test.js`
Expected: FAIL。

- [ ] **Step 3: `src/lib/filter.js` を実装**

```js
export function filterAndSort(articles, opts = {}) {
  const { keyword = '', status = 'all', tag = '', author = '', sortBy = 'added' } = opts
  const kw = keyword.trim().toLowerCase()

  const filtered = articles.filter((it) => {
    if (status !== 'all' && it.status !== status) return false
    if (tag && !(it.tags || []).includes(tag)) return false
    if (author && it.author !== author) return false
    if (kw) {
      const hay = [it.title, it.author, it.memo, ...(it.tags || [])].join(' ').toLowerCase()
      if (!hay.includes(kw)) return false
    }
    return true
  })

  const comparators = {
    added: (x, y) => (y.addedAt || 0) - (x.addedAt || 0),
    read: (x, y) => (y.readAt || 0) - (x.readAt || 0),
    rating: (x, y) => (y.rating || 0) - (x.rating || 0),
  }
  const cmp = comparators[sortBy] || comparators.added
  return [...filtered].sort(cmp)
}

export function uniqueTags(articles) {
  return [...new Set(articles.flatMap((a) => a.tags || []))].sort()
}

export function uniqueAuthors(articles) {
  return [...new Set(articles.map((a) => a.author).filter(Boolean))].sort()
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `pnpm test src/lib/filter.test.js`
Expected: PASS。

- [ ] **Step 5: コミット**

```bash
git add -A
git commit -m "feat: 検索・絞り込み・並び替え(lib/filter)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 6: I/O層(`io/storage.js` + `io/fetchNote.js`)

**Files:**
- Create: `src/io/storage.js`, `src/io/storage.test.js`, `src/io/fetchNote.js`

**Interfaces:**
- Consumes: グローバル `localStorage`(jsdom/ブラウザ)、`fetch`(ブラウザ)。
- Produces:
  - `load(): articles` — localStorageから読み込み。未設定/破損なら `[]`。
  - `save(articles): void` — `{ version:1, articles }` を保存。
  - `fetchArticleHtml(url): Promise<string>` — corsproxy経由でHTML取得。非200は例外。

- [ ] **Step 1: 失敗するテストを書く `src/io/storage.test.js`**

```js
import { describe, it, expect, beforeEach } from 'vitest'
import { load, save } from './storage.js'

beforeEach(() => localStorage.clear())

describe('storage', () => {
  it('save→loadで往復', () => {
    save([{ id: '1', title: 'X' }])
    expect(load()).toEqual([{ id: '1', title: 'X' }])
  })
  it('未設定なら空配列', () => {
    expect(load()).toEqual([])
  })
  it('破損データなら空配列', () => {
    localStorage.setItem('note-reading-log', '{not json')
    expect(load()).toEqual([])
  })
  it('articlesが配列でなければ空配列', () => {
    localStorage.setItem('note-reading-log', JSON.stringify({ version: 1, articles: 'x' }))
    expect(load()).toEqual([])
  })
})
```

- [ ] **Step 2: 失敗を確認**

Run: `pnpm test src/io/storage.test.js`
Expected: FAIL。

- [ ] **Step 3: `src/io/storage.js` を実装**

```js
const KEY = 'note-reading-log'

export function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const data = JSON.parse(raw)
    return Array.isArray(data.articles) ? data.articles : []
  } catch {
    return []
  }
}

export function save(articles) {
  localStorage.setItem(KEY, JSON.stringify({ version: 1, articles }))
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `pnpm test src/io/storage.test.js`
Expected: PASS。

- [ ] **Step 5: `src/io/fetchNote.js` を実装(単体テスト対象外)**

```js
const PROXY = 'https://corsproxy.io/?url='

export async function fetchArticleHtml(url) {
  const res = await fetch(PROXY + encodeURIComponent(url))
  if (!res.ok) throw new Error(`fetch failed: ${res.status}`)
  return await res.text()
}
```

- [ ] **Step 6: 全テストが通ることを確認**

Run: `pnpm test`
Expected: PASS(lib + storage すべて green)。

- [ ] **Step 7: コミット**

```bash
git add -A
git commit -m "feat: I/O層(localStorage保存 + corsproxy取得)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 7: 表示層(`ui/render.js`)+ `main.js` 結線(一覧表示)

**Files:**
- Create: `src/ui/render.js`
- Modify: `src/main.js`(全面置換), `styles.css`(カード/ヘッダースタイル追記)

**Interfaces:**
- Consumes: `lib/filter.js`(`filterAndSort`, `uniqueTags`, `uniqueAuthors`), `io/storage.js`(`load`, `save`)。
- Produces(render.js):
  - `renderStats(el, articles): void`
  - `renderGrid(el, articles, onCardClick): void` — `onCardClick(id)` をカードクリックで呼ぶ。各カードに `dataset.id`。
  - `highlightCard(gridEl, id): void` — 該当カードへスクロール + フラッシュ。
  - `escapeHtml(s): string` / `escapeAttr(s): string`
- 本タスクではフィルタ/追加/編集UIは未配線。動作確認は「localStorageに手で入れたデータが一覧表示されること」。

- [ ] **Step 1: `src/ui/render.js` を実装**

```js
export const STATUS_LABEL = { toread: 'あとで読む', reading: '読んでる途中', read: '読んだ' }

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}
export function escapeAttr(s) {
  return escapeHtml(s)
}

export function renderStats(el, articles) {
  const n = (s) => articles.filter((a) => a.status === s).length
  el.textContent = `総数 ${articles.length}・あとで読む ${n('toread')}・読んでる途中 ${n('reading')}・読んだ ${n('read')}`
}

export function renderGrid(el, articles, onCardClick) {
  el.innerHTML = ''
  if (!articles.length) {
    const p = document.createElement('p')
    p.className = 'empty'
    p.textContent = '記事がありません。上のバーからnote記事のURLを追加してください。'
    el.appendChild(p)
    return
  }
  for (const a of articles) el.appendChild(card(a, onCardClick))
}

function stars(r = 0) {
  return '★'.repeat(r) + '☆'.repeat(5 - r)
}

function card(a, onCardClick) {
  const el = document.createElement('article')
  el.className = 'card'
  el.tabIndex = 0
  el.dataset.id = a.id

  const thumb = document.createElement('div')
  thumb.className = 'card-thumb'
  if (a.thumbnail) {
    const img = document.createElement('img')
    img.src = a.thumbnail
    img.alt = ''
    img.loading = 'lazy'
    img.addEventListener('error', () => { thumb.classList.add('no-img'); img.remove() })
    thumb.appendChild(img)
  } else {
    thumb.classList.add('no-img')
  }

  const body = document.createElement('div')
  body.className = 'card-body'
  body.innerHTML = `
    <span class="badge badge-${a.status}">${STATUS_LABEL[a.status] || ''}</span>
    <h2 class="card-title">${escapeHtml(a.title || '(無題)')}</h2>
    <p class="card-author">${escapeHtml(a.author || '')}</p>
    <p class="card-rating">${stars(a.rating || 0)}</p>
    <p class="card-tags">${(a.tags || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</p>`

  el.append(thumb, body)
  const fire = () => onCardClick(a.id)
  el.addEventListener('click', fire)
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter') fire() })
  return el
}

export function highlightCard(gridEl, id) {
  const el = [...gridEl.children].find((c) => c.dataset && c.dataset.id === id)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  el.classList.add('flash')
  setTimeout(() => el.classList.remove('flash'), 1200)
}
```

- [ ] **Step 2: `src/main.js` を全面置換(この時点では一覧表示のみ)**

```js
import { load, save } from './io/storage.js'
import { filterAndSort } from './lib/filter.js'
import { renderStats, renderGrid, highlightCard } from './ui/render.js'

const state = {
  articles: load(),
  filter: { keyword: '', status: 'all', tag: '', author: '', sortBy: 'added' },
}

const els = {
  stats: document.getElementById('stats'),
  grid: document.getElementById('grid'),
}

function onCardClick(id) {
  console.log('card clicked:', id) // Task 10 で編集モーダルに差し替え
}

function renderView() {
  renderStats(els.stats, state.articles)
  renderGrid(els.grid, filterAndSort(state.articles, state.filter), onCardClick)
}

renderView()

// デバッグ用に公開(手動検証で使用)
window.__noteLog = { state, save, renderView, highlightCard, els }
```

- [ ] **Step 3: `styles.css` にカード/ヘッダースタイルを追記**

```css
.add-bar { display: flex; gap: 8px; padding: 12px 20px; }
.add-bar input { flex: 1; padding: 8px 10px; border: 1px solid var(--line); border-radius: 6px; }
.add-bar button, .filter-bar button, .backup-actions button, .import-label {
  padding: 8px 12px; border: 1px solid var(--line); border-radius: 6px; background: #fff;
}
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; padding: 20px; }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 10px; overflow: hidden; cursor: pointer; transition: box-shadow .15s; display: flex; flex-direction: column; }
.card:hover, .card:focus { box-shadow: 0 4px 14px rgba(0,0,0,.1); outline: none; }
.card.flash { box-shadow: 0 0 0 3px var(--accent); }
.card-thumb { aspect-ratio: 16/9; background: #eee; }
.card-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.card-thumb.no-img { background: linear-gradient(135deg, #e8f5f1, #d6efe7); }
.card-body { padding: 10px 12px; display: flex; flex-direction: column; gap: 4px; }
.card-title { font-size: 15px; margin: 0; line-height: 1.4; }
.card-author { color: var(--muted); font-size: 12px; margin: 0; }
.card-rating { color: #f5b301; margin: 0; letter-spacing: 1px; font-size: 13px; }
.card-tags { display: flex; flex-wrap: wrap; gap: 4px; margin: 4px 0 0; }
.tag { background: #eef3f2; color: #336; font-size: 11px; padding: 2px 6px; border-radius: 999px; }
.badge { align-self: flex-start; font-size: 11px; padding: 2px 8px; border-radius: 999px; color: #fff; }
.badge-toread { background: #888; }
.badge-reading { background: #e08a00; }
.badge-read { background: var(--accent); }
.empty { color: var(--muted); padding: 40px 20px; text-align: center; grid-column: 1 / -1; }
```

- [ ] **Step 4: 手動で一覧表示を確認**

Run: `pnpm dev`、ブラウザで `http://localhost:5290` を開く。
DevToolsのConsoleで次を実行してダミーデータを投入:

```js
__noteLog.state.articles = [
  { id:'1', url:'https://note.com/u/n/1', title:'テスト記事', author:'著者A', authorUrl:null, thumbnail:null, excerpt:'', publishedAt:null, status:'read', rating:4, tags:['tech','メモ'], memo:'よかった', addedAt:Date.now(), readAt:Date.now() }
]; __noteLog.renderView()
```

Expected: カードが1枚表示され、バッジ「読んだ」・★4・タグ2個・著者が出る。空配列に戻すと空メッセージ表示。

- [ ] **Step 5: コミット**

```bash
git add -A
git commit -m "feat: カード一覧表示(ui/render)とmain結線

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 8: 追加バー(`ui/addBar.js`)— 取得→プレビュー→追加 / 手動フォールバック

**Files:**
- Create: `src/ui/addBar.js`
- Modify: `src/main.js`(addBar結線・重複ハイライト), `styles.css`(プレビュー/フォーム)

**Interfaces:**
- Consumes: `render.js`(`escapeHtml`, `escapeAttr`)。`main.js` から `onAdd`/`deps` を受け取る。
- Produces:
  - `initAddBar({ onAdd, deps }): void`
    - `deps = { fetchArticleHtml, parseNoteMetadata, normalizeUrl, idFromUrl, isNoteUrl }`
    - `onAdd(record): boolean` — 追加成功で `true`、重複等で `false`(その場合フォームは維持)。
  - record は §データモデル準拠(`id, url, title, author, authorUrl, thumbnail, excerpt, publishedAt, status, rating, tags, memo, addedAt, readAt`)。

- [ ] **Step 1: `src/ui/addBar.js` を実装**

```js
import { escapeHtml, escapeAttr } from './render.js'

export function initAddBar({ onAdd, deps }) {
  const input = document.getElementById('url-input')
  const fetchBtn = document.getElementById('fetch-btn')
  const preview = document.getElementById('add-preview')

  fetchBtn.addEventListener('click', handleFetch)
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleFetch() })

  async function handleFetch() {
    const raw = input.value.trim()
    if (!raw) return
    let url
    try { url = deps.normalizeUrl(raw) } catch { showManual(raw, 'URLの形式が正しくありません'); return }

    setBusy(true)
    try {
      const html = await deps.fetchArticleHtml(url)
      const meta = deps.parseNoteMetadata(html, url)
      showForm(url, meta, deps.isNoteUrl(url) ? '' : 'note.com以外のURLです。取得できた範囲で表示します')
    } catch {
      showManual(url, '自動取得に失敗しました。手動で入力してください')
    } finally {
      setBusy(false)
    }
  }

  function showManual(url, message) {
    showForm(url, { title: '', author: '', authorUrl: null, thumbnail: null, excerpt: '', publishedAt: null }, message)
  }

  function showForm(url, meta, message) {
    preview.hidden = false
    preview.innerHTML = `
      ${message ? `<p class="warn">${escapeHtml(message)}</p>` : ''}
      <div class="preview-form">
        ${meta.thumbnail ? `<img class="preview-thumb" src="${escapeAttr(meta.thumbnail)}" alt="" />` : ''}
        <label>タイトル<input name="title" value="${escapeAttr(meta.title || '')}" /></label>
        <label>著者<input name="author" value="${escapeAttr(meta.author || '')}" /></label>
        <div class="form-row">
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
        <div class="preview-actions">
          <button type="button" class="add-confirm">追加</button>
          <button type="button" class="add-cancel">キャンセル</button>
        </div>
        <input type="hidden" name="thumbnail" value="${escapeAttr(meta.thumbnail || '')}" />
        <input type="hidden" name="authorUrl" value="${escapeAttr(meta.authorUrl || '')}" />
        <input type="hidden" name="excerpt" value="${escapeAttr(meta.excerpt || '')}" />
        <input type="hidden" name="publishedAt" value="${escapeAttr(meta.publishedAt || '')}" />
      </div>`

    preview.querySelector('.add-cancel').addEventListener('click', reset)
    preview.querySelector('.add-confirm').addEventListener('click', () => confirmAdd(url))
  }

  function confirmAdd(url) {
    const get = (n) => preview.querySelector(`[name="${n}"]`).value
    const status = get('status')
    const now = Date.now()
    const record = {
      id: deps.idFromUrl(url),
      url,
      title: get('title').trim(),
      author: get('author').trim(),
      authorUrl: get('authorUrl') || null,
      thumbnail: get('thumbnail') || null,
      excerpt: get('excerpt'),
      publishedAt: get('publishedAt') || null,
      status,
      rating: Number(get('rating')) || 0,
      tags: get('tags').split(',').map((t) => t.trim()).filter(Boolean),
      memo: get('memo').trim(),
      addedAt: now,
      readAt: status === 'read' ? now : null,
    }
    if (onAdd(record)) reset()
  }

  function reset() {
    preview.hidden = true
    preview.innerHTML = ''
    input.value = ''
  }

  function setBusy(b) {
    fetchBtn.disabled = b
    fetchBtn.textContent = b ? '取得中…' : '取得'
  }
}
```

- [ ] **Step 2: `src/main.js` にaddBarを結線**

`src/main.js` の import群に追加:

```js
import { fetchArticleHtml } from './io/fetchNote.js'
import { parseNoteMetadata } from './lib/parseNote.js'
import { normalizeUrl, idFromUrl, isNoteUrl } from './lib/url.js'
import { addArticle } from './lib/store.js'
import { initAddBar } from './ui/addBar.js'
```

`renderView()` 呼び出しの直前に追加:

```js
function onDataChanged() {
  save(state.articles)
  renderView()
}

initAddBar({
  deps: { fetchArticleHtml, parseNoteMetadata, normalizeUrl, idFromUrl, isNoteUrl },
  onAdd: (record) => {
    const { articles, duplicateId } = addArticle(state.articles, record)
    if (duplicateId) {
      alert('この記事はすでに登録済みです')
      highlightCard(els.grid, duplicateId)
      return false
    }
    state.articles = articles
    onDataChanged()
    return true
  },
})
```

末尾の `renderView()` を `onDataChanged()` に変更(初回保存 + 描画)。

- [ ] **Step 3: `styles.css` にプレビュー/フォームスタイルを追記**

```css
.add-preview { margin: 0 20px 12px; }
.preview-form { background: #fff; border: 1px solid var(--line); border-radius: 10px; padding: 16px; display: flex; flex-direction: column; gap: 10px; max-width: 560px; }
.preview-form label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: #444; }
.preview-form input, .preview-form select, .preview-form textarea { padding: 7px 9px; border: 1px solid var(--line); border-radius: 6px; font: inherit; }
.form-row { display: flex; gap: 12px; }
.form-row label { flex: 1; }
.preview-thumb { width: 100%; max-height: 180px; object-fit: cover; border-radius: 6px; }
.preview-actions { display: flex; gap: 8px; }
.add-confirm { background: var(--accent); color: #fff; border: none; padding: 8px 16px; border-radius: 6px; }
.add-cancel { background: #fff; border: 1px solid var(--line); padding: 8px 16px; border-radius: 6px; }
.warn { color: #c0392b; font-size: 13px; margin: 0 0 8px; }
```

- [ ] **Step 4: 手動で追加フローを確認**

Run: `pnpm dev`。実在のnote記事URL(例:任意のnote.com記事)を貼って「取得」。
Expected:
- 取得成功 → タイトル/著者/サムネが入ったフォーム → 「追加」でカード表示・リロード後も残る。
- 取得失敗(オフライン等で再現可)→ 警告 + URL記入済みの手動フォームが出て、手入力で追加できる。
- 同じURLを再追加 → 「すでに登録済み」アラート + 既存カードへスクロール。

- [ ] **Step 5: コミット**

```bash
git add -A
git commit -m "feat: URL取得→プレビュー→追加と手動フォールバック(ui/addBar)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 9: 絞り込みバー(`ui/filterBar.js`)

**Files:**
- Create: `src/ui/filterBar.js`
- Modify: `src/main.js`(filterBar結線), `styles.css`(フィルタUI)

**Interfaces:**
- Consumes: `render.js`(`escapeHtml`, `escapeAttr`)。`main.js` から `state` と `onChange` を受け取る。
- Produces:
  - `initFilterBar(container, state, onChange): { refreshOptions(tags, authors) }`
    - キーワード入力・ステータスタブ・タグselect・著者select・並び替えselectを一度だけ構築。
    - 各操作で `state.filter` を更新し `onChange()` を呼ぶ(描画はmain側)。
    - `refreshOptions` はデータ変更時にタグ/著者の選択肢を再構築(現在の選択は可能なら維持)。

- [ ] **Step 1: `src/ui/filterBar.js` を実装**

```js
import { escapeHtml, escapeAttr } from './render.js'

const STATUS_TABS = [
  ['all', 'すべて'], ['toread', 'あとで読む'], ['reading', '読んでる途中'], ['read', '読んだ'],
]

export function initFilterBar(container, state, onChange) {
  container.innerHTML = `
    <input id="kw" type="search" placeholder="検索(タイトル・著者・感想・タグ)" />
    <div class="status-tabs">
      ${STATUS_TABS.map(([v, l]) => `<button type="button" data-status="${v}"${state.filter.status === v ? ' class="active"' : ''}>${l}</button>`).join('')}
    </div>
    <select id="tag-select"><option value="">タグ:すべて</option></select>
    <select id="author-select"><option value="">著者:すべて</option></select>
    <select id="sort-select">
      <option value="added">追加日順</option>
      <option value="read">読了日順</option>
      <option value="rating">評価順</option>
    </select>`

  const kw = container.querySelector('#kw')
  kw.value = state.filter.keyword
  kw.addEventListener('input', () => { state.filter.keyword = kw.value; onChange() })

  container.querySelectorAll('.status-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filter.status = btn.dataset.status
      container.querySelectorAll('.status-tabs button').forEach((b) => b.classList.toggle('active', b === btn))
      onChange()
    })
  })

  const tagSel = container.querySelector('#tag-select')
  tagSel.addEventListener('change', () => { state.filter.tag = tagSel.value; onChange() })

  const authorSel = container.querySelector('#author-select')
  authorSel.addEventListener('change', () => { state.filter.author = authorSel.value; onChange() })

  const sortSel = container.querySelector('#sort-select')
  sortSel.value = state.filter.sortBy
  sortSel.addEventListener('change', () => { state.filter.sortBy = sortSel.value; onChange() })

  function fill(sel, allLabel, values, current) {
    sel.innerHTML = `<option value="">${allLabel}</option>` +
      values.map((v) => `<option value="${escapeAttr(v)}">${escapeHtml(v)}</option>`).join('')
    sel.value = values.includes(current) ? current : ''
  }

  function refreshOptions(tags, authors) {
    fill(tagSel, 'タグ:すべて', tags, state.filter.tag)
    fill(authorSel, '著者:すべて', authors, state.filter.author)
    // 選択肢から消えた値はフィルタからも外す
    state.filter.tag = tagSel.value
    state.filter.author = authorSel.value
  }

  return { refreshOptions }
}
```

- [ ] **Step 2: `src/main.js` にfilterBarを結線**

import群に追加:

```js
import { filterAndSort, uniqueTags, uniqueAuthors } from './lib/filter.js'
import { initFilterBar } from './ui/filterBar.js'
```

(既存の `filterAndSort` のimportは上の行に統合し重複させないこと。)

`els` に追加: `filterBar: document.getElementById('filter-bar')`。

`onDataChanged` を更新し、filterBar初期化を追加:

```js
let filterBar

function onDataChanged() {
  save(state.articles)
  filterBar.refreshOptions(uniqueTags(state.articles), uniqueAuthors(state.articles))
  renderView()
}

filterBar = initFilterBar(els.filterBar, state, renderView)
```

(`filterBar = initFilterBar(...)` は `initAddBar(...)` より前、かつ最初の `onDataChanged()` より前に置く。)

- [ ] **Step 3: `styles.css` にフィルタUIスタイルを追記**

```css
.filter-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 0 20px 8px; }
.filter-bar #kw { flex: 1; min-width: 180px; padding: 7px 10px; border: 1px solid var(--line); border-radius: 6px; }
.filter-bar select { padding: 7px 9px; border: 1px solid var(--line); border-radius: 6px; background: #fff; }
.status-tabs { display: flex; gap: 4px; }
.status-tabs button { background: #fff; border: 1px solid var(--line); padding: 6px 10px; border-radius: 999px; font-size: 13px; }
.status-tabs button.active { background: var(--accent); color: #fff; border-color: var(--accent); }
```

- [ ] **Step 4: 手動で絞り込みを確認**

Run: `pnpm dev`。複数記事(異なるステータス・タグ・著者・評価)を追加。
Expected: キーワード検索/ステータスタブ/タグ・著者select/並び替えが効き、件数表示と一覧が連動。記事を削除・追加するとタグ/著者の選択肢も更新される。

- [ ] **Step 5: コミット**

```bash
git add -A
git commit -m "feat: 検索・絞り込み・並び替えUI(ui/filterBar)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 10: 編集モーダル(`ui/editModal.js`)

**Files:**
- Create: `src/ui/editModal.js`
- Modify: `src/main.js`(onCardClickを差し替え), `styles.css`(モーダル)

**Interfaces:**
- Consumes: `render.js`(`escapeHtml`, `escapeAttr`)。`main.js` から記事と `{ onSave, onDelete }`。
- Produces:
  - `openEditModal(article, { onSave, onDelete }): void`
    - `onSave(patch)` の patch は `{ status, rating, tags, memo }`。
    - `onDelete()` は確認後に呼ぶ。

- [ ] **Step 1: `src/ui/editModal.js` を実装**

```js
import { escapeHtml, escapeAttr } from './render.js'

const STATUS = [['toread', 'あとで読む'], ['reading', '読んでる途中'], ['read', '読んだ']]

export function openEditModal(article, { onSave, onDelete }) {
  const root = document.getElementById('modal-root')
  root.innerHTML = `
    <div class="modal-overlay">
      <div class="modal">
        <h2 class="modal-title">${escapeHtml(article.title || '(無題)')}</h2>
        <p class="modal-author">${escapeHtml(article.author || '')}</p>
        <a class="modal-link" href="${escapeAttr(article.url)}" target="_blank" rel="noopener">記事を開く ↗</a>
        <div class="form-row">
          <label>ステータス
            <select name="status">${STATUS.map(([v, l]) => `<option value="${v}"${article.status === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
          </label>
          <label>評価
            <select name="rating">${[0, 1, 2, 3, 4, 5].map((n) => `<option value="${n}"${(article.rating || 0) === n ? ' selected' : ''}>${n === 0 ? '未評価' : '★'.repeat(n)}</option>`).join('')}</select>
          </label>
        </div>
        <label>タグ(カンマ区切り)<input name="tags" value="${escapeAttr((article.tags || []).join(', '))}" /></label>
        <label>感想<textarea name="memo" rows="4">${escapeHtml(article.memo || '')}</textarea></label>
        <div class="modal-actions">
          <button type="button" class="modal-save">保存</button>
          <button type="button" class="modal-delete">削除</button>
          <button type="button" class="modal-cancel">閉じる</button>
        </div>
      </div>
    </div>`

  const close = () => { root.innerHTML = '' }
  const get = (n) => root.querySelector(`[name="${n}"]`).value

  root.querySelector('.modal-overlay').addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) close()
  })
  root.querySelector('.modal-cancel').addEventListener('click', close)
  root.querySelector('.modal-save').addEventListener('click', () => {
    onSave({
      status: get('status'),
      rating: Number(get('rating')) || 0,
      tags: get('tags').split(',').map((t) => t.trim()).filter(Boolean),
      memo: get('memo').trim(),
    })
    close()
  })
  root.querySelector('.modal-delete').addEventListener('click', () => {
    if (confirm('この記事を削除しますか?')) { onDelete(); close() }
  })
}
```

- [ ] **Step 2: `src/main.js` の `onCardClick` を差し替え**

import群に追加:

```js
import { updateArticle, removeArticle } from './lib/store.js'
import { openEditModal } from './ui/editModal.js'
```

(`addArticle` のimport行に `updateArticle, removeArticle` を統合。)

`onCardClick` を置換:

```js
function onCardClick(id) {
  const article = state.articles.find((a) => a.id === id)
  if (!article) return
  openEditModal(article, {
    onSave: (patch) => { state.articles = updateArticle(state.articles, id, patch, Date.now()); onDataChanged() },
    onDelete: () => { state.articles = removeArticle(state.articles, id); onDataChanged() },
  })
}
```

- [ ] **Step 3: `styles.css` にモーダルスタイルを追記**

```css
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; padding: 20px; z-index: 10; }
.modal { background: #fff; border-radius: 12px; padding: 20px; width: 100%; max-width: 460px; display: flex; flex-direction: column; gap: 10px; max-height: 90vh; overflow: auto; }
.modal-title { font-size: 17px; margin: 0; }
.modal-author { color: var(--muted); font-size: 13px; margin: 0; }
.modal-link { color: var(--accent); font-size: 13px; text-decoration: none; }
.modal label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: #444; }
.modal input, .modal select, .modal textarea { padding: 7px 9px; border: 1px solid var(--line); border-radius: 6px; font: inherit; }
.modal-actions { display: flex; gap: 8px; margin-top: 6px; }
.modal-save { background: var(--accent); color: #fff; border: none; padding: 8px 16px; border-radius: 6px; }
.modal-delete { background: #fff; color: #c0392b; border: 1px solid #e0b4ad; padding: 8px 16px; border-radius: 6px; }
.modal-cancel { background: #fff; border: 1px solid var(--line); padding: 8px 16px; border-radius: 6px; margin-left: auto; }
```

- [ ] **Step 4: 手動で編集/削除を確認**

Run: `pnpm dev`。カードをクリック→モーダルでステータス/評価/タグ/感想を変更→保存。
Expected: カードに反映、リロード後も保持。「読んだ」に変更すると読了日順で上位に来る。削除は確認後に消える。オーバーレイ外クリック/閉じるで閉じる。

- [ ] **Step 5: コミット**

```bash
git add -A
git commit -m "feat: 記事編集・削除モーダル(ui/editModal)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 11: バックアップ(`ui/backup.js`)— JSONエクスポート/インポート

**Files:**
- Create: `src/ui/backup.js`
- Modify: `src/main.js`(backup結線)

**Interfaces:**
- Consumes: `main.js` から `{ getArticles, setArticles }`。
- Produces:
  - `initBackup({ getArticles, setArticles }): void`
    - エクスポート: `{ version:1, articles }` を `note-reading-log.json` でダウンロード。
    - インポート: JSON読込→`articles` が配列なら `setArticles`、不正なら警告(既存維持)。

- [ ] **Step 1: `src/ui/backup.js` を実装**

```js
export function initBackup({ getArticles, setArticles }) {
  const exportBtn = document.getElementById('export-btn')
  const importInput = document.getElementById('import-input')

  exportBtn.addEventListener('click', () => {
    const payload = JSON.stringify({ version: 1, articles: getArticles() }, null, 2)
    const blob = new Blob([payload], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'note-reading-log.json'
    a.click()
    URL.revokeObjectURL(a.href)
  })

  importInput.addEventListener('change', async () => {
    const file = importInput.files && importInput.files[0]
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (!Array.isArray(data.articles)) throw new Error('bad format')
      setArticles(data.articles)
      alert(`${data.articles.length}件を読み込みました`)
    } catch {
      alert('インポートに失敗しました(JSON形式が不正です)')
    } finally {
      importInput.value = ''
    }
  })
}
```

- [ ] **Step 2: `src/main.js` にbackupを結線**

import群に追加:

```js
import { initBackup } from './ui/backup.js'
```

`initAddBar(...)` の近くに追加:

```js
initBackup({
  getArticles: () => state.articles,
  setArticles: (arr) => { state.articles = arr; onDataChanged() },
})
```

- [ ] **Step 3: 手動でバックアップを確認**

Run: `pnpm dev`。数件追加→「エクスポート」で `note-reading-log.json` がダウンロードされる。
DevToolsで `localStorage.clear()` 後リロード→空。→「インポート」でそのJSONを選択→件数復元。不正JSON(適当なテキストファイル)を選ぶと警告が出て既存データは保持。

- [ ] **Step 4: コミット**

```bash
git add -A
git commit -m "feat: JSONエクスポート/インポート(ui/backup)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 12: 仕上げ(README + 受け入れ確認)

**Files:**
- Create: `README.md`

**Interfaces:**
- Consumes: 全タスクの成果物。
- Produces: 受け入れ基準を満たす完成物 + 説明書。

- [ ] **Step 1: 全テストが green か確認**

Run: `pnpm test`
Expected: PASS(url / parseNote / store / filter / storage の全テスト)。

- [ ] **Step 2: ビルドが通るか確認**

Run: `pnpm build`
Expected: エラーなく `dist/` 生成。

- [ ] **Step 3: 受け入れ基準を手動確認(`pnpm dev`)**

設計書 §11 を順に確認:
1. note記事URL貼付→取得→カード追加できる。
2. 取得失敗時も手動入力で登録できる(入力が消えない)。
3. ステータス/評価/タグ/感想を編集→保存、リロード後も保持。
4. 検索・ステータス/タグ/著者の絞り込み・並び替えが動く。
5. JSONエクスポート→`localStorage.clear()`→インポートで復元できる。
6. `pnpm test` が全green。
7. `pnpm dev`(port 5290)で上記が動作。

- [ ] **Step 4: `README.md` を作成**

```markdown
# note読書ログ

note.com で読んだ記事をURL貼付で取り込み、ステータス・評価・タグ・感想を付けて管理する個人用Webアプリ。データは端末内(localStorage)に保存。

## 開発

```bash
pnpm install
pnpm dev      # http://localhost:5290
pnpm test     # Vitest
pnpm build    # 本番ビルド(dist/)
```

## 構成

- `src/lib/` 純粋ロジック(URL処理・メタ解析・CRUD・絞り込み)— Vitestでテスト
- `src/io/` localStorage保存・corsproxy経由のメタ取得
- `src/ui/` 一覧描画・追加バー・絞り込み・編集モーダル・バックアップ
- `src/main.js` 状態保持と結線

## 仕様メモ

- メタ取得は `corsproxy.io` 経由(失敗時は手動入力にフォールバック)。
- 保存形式: `{ version: 1, articles: [...] }`(エクスポートJSONも同形式)。
- ステータス: あとで読む / 読んでる途中 / 読んだ。
```

- [ ] **Step 5: コミット**

```bash
git add -A
git commit -m "docs: README追加と仕上げ

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review チェック結果

- **Spec coverage:** §2機能(URL自動取得=T3/T8、ステータス=T4/T10、評価感想タグ=T8/T10、検索絞り込み=T5/T9、件数=T7、バックアップ=T11)、§4構成(T1/各タスク)、§5データモデル(T8で全項目生成)、§9エラー処理(T8フォールバック・重複、T6破損耐性、T11不正JSON、render画像onerror)、§10テスト(T2–T6)、§11受け入れ(T12)を網羅。
- **Placeholder scan:** 各stepに実コードを記載。「TBD/後で実装」なし。
- **Type consistency:** `addArticle`戻り値 `{articles,duplicateId}`、`updateArticle(.., now)`、`filterAndSort(opts)`、`escapeHtml/escapeAttr`(render.jsからexport→addBar/filterBar/editModalでimport)、`initFilterBar`戻り `{refreshOptions}` をmainで使用 — 全タスクで一致。
