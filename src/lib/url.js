export function normalizeUrl(input) {
  const u = new URL(String(input).trim())
  u.hash = ''
  u.search = ''
  if (u.pathname.length > 1 && u.pathname.endsWith('/')) {
    u.pathname = u.pathname.replace(/\/+$/, '')
  }
  return u.toString()
}

export function isNoteUrl(url) {
  try {
    const host = new URL(url).hostname
    return host === 'note.com' || host.endsWith('.note.com')
  } catch {
    return false
  }
}

export function idFromUrl(url) {
  const u = new URL(url)
  const m = u.pathname.match(/\/n\/([A-Za-z0-9]+)/)
  if (m) return m[1]
  return (u.hostname + u.pathname)
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
