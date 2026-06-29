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
