// Vercel Serverless Function: note記事HTMLをサーバー側で取得して返す。
// ブラウザのCORS制約を受けず、公開プロキシにも依存しない。
// SSRF対策として note.com 系ホストの http(s) のみ許可する。

export default async function handler(req, res) {
  const url = req.query && req.query.url
  if (!url || typeof url !== 'string') {
    res.status(400).send('missing url')
    return
  }

  let target
  try {
    target = new URL(url)
  } catch {
    res.status(400).send('bad url')
    return
  }

  const okProtocol = target.protocol === 'http:' || target.protocol === 'https:'
  const okHost = target.hostname === 'note.com' || target.hostname.endsWith('.note.com')
  if (!okProtocol || !okHost) {
    res.status(403).send('only note.com URLs are allowed')
    return
  }

  try {
    const upstream = await fetch(target.toString(), {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ja,en;q=0.8',
      },
    })
    const html = await upstream.text()
    res.setHeader('content-type', 'text/plain; charset=utf-8')
    // 同じ記事の再取得はエッジキャッシュで軽くする(1日)
    res.setHeader('cache-control', 's-maxage=86400, stale-while-revalidate=86400')
    res.status(upstream.ok ? 200 : 502).send(html)
  } catch {
    res.status(502).send('upstream fetch failed')
  }
}
