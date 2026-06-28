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
