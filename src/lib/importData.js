import { idFromUrl } from './url.js'

const STATUSES = ['toread', 'reading', 'read']

// Parse-and-sanitize an imported backup payload into a clean articles array.
// Throws if the payload isn't a recognizable backup object.
export function sanitizeImportedArticles(raw, now) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.articles)) {
    throw new Error('invalid backup')
  }
  const out = []
  for (const rec of raw.articles) {
    if (!rec || typeof rec !== 'object') continue
    const url = typeof rec.url === 'string' ? rec.url : ''
    let id = typeof rec.id === 'string' && rec.id ? rec.id : ''
    if (!id && url) { try { id = idFromUrl(url) } catch { id = '' } }
    if (!id) continue // drop records with no usable id
    const status = STATUSES.includes(rec.status) ? rec.status : 'toread'
    const ratingNum = Math.round(Number(rec.rating))
    const rating = Number.isFinite(ratingNum) ? Math.max(0, Math.min(5, ratingNum)) : 0
    const addedAt = Number.isFinite(rec.addedAt) ? rec.addedAt : now
    const readAt = Number.isFinite(rec.readAt) ? rec.readAt : (status === 'read' ? now : null)
    out.push({
      id,
      url,
      title: typeof rec.title === 'string' ? rec.title : '',
      author: typeof rec.author === 'string' ? rec.author : '',
      authorUrl: typeof rec.authorUrl === 'string' ? rec.authorUrl : null,
      thumbnail: typeof rec.thumbnail === 'string' ? rec.thumbnail : null,
      excerpt: typeof rec.excerpt === 'string' ? rec.excerpt : '',
      publishedAt: typeof rec.publishedAt === 'string' ? rec.publishedAt : null,
      status,
      rating,
      tags: Array.isArray(rec.tags) ? rec.tags.filter((t) => typeof t === 'string') : [],
      memo: typeof rec.memo === 'string' ? rec.memo : '',
      addedAt,
      readAt,
    })
  }
  return out
}
