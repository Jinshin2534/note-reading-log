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
