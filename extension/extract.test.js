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
