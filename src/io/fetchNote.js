const PROXIES = [
  (u) => 'https://corsproxy.io/?url=' + encodeURIComponent(u),
  (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
]

export async function fetchArticleHtml(url) {
  let lastErr
  for (const make of PROXIES) {
    try {
      const res = await fetch(make(url))
      if (!res.ok) { lastErr = new Error(`fetch failed: ${res.status}`); continue }
      return await res.text()
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr || new Error('fetch failed')
}
