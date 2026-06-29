// 記事HTMLの取得元(上から順に試し、最初に成功したものを使う)。
// 1) 同一オリジンの /api/fetch (Vercelのサーバーレス関数。CORS不要・最も安定)
// 2) 公開CORSプロキシ(関数が無いローカル開発や拡張ページ向けのフォールバック)
const SOURCES = [
  (u) => '/api/fetch?url=' + encodeURIComponent(u),
  (u) => 'https://corsproxy.io/?url=' + encodeURIComponent(u),
  (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
]

async function fetchWithTimeout(url, ms = 12000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try {
    return await fetch(url, { signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchArticleHtml(url) {
  let lastErr
  for (const make of SOURCES) {
    try {
      const res = await fetchWithTimeout(make(url))
      if (!res.ok) {
        lastErr = new Error(`fetch failed: ${res.status}`)
        continue
      }
      return await res.text()
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr || new Error('fetch failed')
}
