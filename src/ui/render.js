export const STATUS_LABEL = { toread: 'あとで読む', reading: '読んでる途中', read: '読んだ' }

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}
export function escapeAttr(s) {
  return escapeHtml(s)
}

export function renderStats(el, articles) {
  const n = (s) => articles.filter((a) => a.status === s).length
  el.textContent = `総数 ${articles.length}・あとで読む ${n('toread')}・読んでる途中 ${n('reading')}・読んだ ${n('read')}`
}

export function renderGrid(el, articles, onCardClick) {
  el.innerHTML = ''
  if (!articles.length) {
    const p = document.createElement('p')
    p.className = 'empty'
    p.textContent = '記事がありません。上のバーからnote記事のURLを追加してください。'
    el.appendChild(p)
    return
  }
  for (const a of articles) el.appendChild(card(a, onCardClick))
}

function stars(r = 0) {
  const n = Math.max(0, Math.min(5, r))
  return '★'.repeat(n) + '☆'.repeat(5 - n)
}

function card(a, onCardClick) {
  const el = document.createElement('article')
  el.className = 'card'
  el.tabIndex = 0
  el.dataset.id = a.id

  const thumb = document.createElement('div')
  thumb.className = 'card-thumb'
  if (a.thumbnail) {
    const img = document.createElement('img')
    img.src = a.thumbnail
    img.alt = ''
    img.loading = 'lazy'
    img.addEventListener('error', () => { thumb.classList.add('no-img'); img.remove() })
    thumb.appendChild(img)
  } else {
    thumb.classList.add('no-img')
  }

  const body = document.createElement('div')
  body.className = 'card-body'
  const safeStatus = STATUS_LABEL[a.status] ? a.status : 'toread'
  body.innerHTML = `
    <span class="badge badge-${safeStatus}">${STATUS_LABEL[safeStatus]}</span>
    <h2 class="card-title">${escapeHtml(a.title || '(無題)')}</h2>
    <p class="card-author">${escapeHtml(a.author || '')}</p>
    ${a.excerpt ? `<p class="card-excerpt">${escapeHtml(a.excerpt)}</p>` : ''}
    <p class="card-rating">${stars(a.rating || 0)}</p>
    <p class="card-tags">${(a.tags || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</p>`

  el.append(thumb, body)
  const fire = () => onCardClick(a.id)
  el.addEventListener('click', fire)
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter') fire() })
  return el
}

export function highlightCard(gridEl, id) {
  const el = [...gridEl.children].find((c) => c.dataset && c.dataset.id === id)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  el.classList.add('flash')
  setTimeout(() => el.classList.remove('flash'), 1200)
}
