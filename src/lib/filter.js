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
