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
