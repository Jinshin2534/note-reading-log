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
