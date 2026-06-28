const PROXY = 'https://corsproxy.io/?url='

export async function fetchArticleHtml(url) {
  const res = await fetch(PROXY + encodeURIComponent(url))
  if (!res.ok) throw new Error(`fetch failed: ${res.status}`)
  return await res.text()
}
