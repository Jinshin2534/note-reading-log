import { escapeHtml, escapeAttr } from './render.js'

export function initAddBar({ onAdd, deps }) {
  const input = document.getElementById('url-input')
  const fetchBtn = document.getElementById('fetch-btn')
  const preview = document.getElementById('add-preview')

  fetchBtn.addEventListener('click', handleFetch)
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleFetch() })

  async function handleFetch() {
    const raw = input.value.trim()
    if (!raw) return
    let url
    try { url = deps.normalizeUrl(raw) } catch { showManual(raw, 'URLの形式が正しくありません'); return }

    setBusy(true)
    try {
      const html = await deps.fetchArticleHtml(url)
      const meta = deps.parseNoteMetadata(html, url)
      showForm(url, meta, deps.isNoteUrl(url) ? '' : 'note.com以外のURLです。取得できた範囲で表示します')
    } catch {
      showManual(url, '自動取得に失敗しました。手動で入力してください')
    } finally {
      setBusy(false)
    }
  }

  function showManual(url, message) {
    showForm(url, { title: '', author: '', authorUrl: null, thumbnail: null, excerpt: '', publishedAt: null }, message)
  }

  function showForm(url, meta, message) {
    preview.hidden = false
    preview.innerHTML = `
      ${message ? `<p class="warn">${escapeHtml(message)}</p>` : ''}
      <div class="preview-form">
        ${meta.thumbnail ? `<img class="preview-thumb" src="${escapeAttr(meta.thumbnail)}" alt="" />` : ''}
        <label>タイトル<input name="title" value="${escapeAttr(meta.title || '')}" /></label>
        <label>著者<input name="author" value="${escapeAttr(meta.author || '')}" /></label>
        <div class="form-row">
          <label>ステータス
            <select name="status">
              <option value="toread">あとで読む</option>
              <option value="reading">読んでる途中</option>
              <option value="read">読んだ</option>
            </select>
          </label>
          <label>評価
            <select name="rating">
              ${[0, 1, 2, 3, 4, 5].map((n) => `<option value="${n}">${n === 0 ? '未評価' : '★'.repeat(n)}</option>`).join('')}
            </select>
          </label>
        </div>
        <label>タグ(カンマ区切り)<input name="tags" placeholder="tech, あとで読む" /></label>
        <label>感想<textarea name="memo" rows="2"></textarea></label>
        <div class="preview-actions">
          <button type="button" class="add-confirm">追加</button>
          <button type="button" class="add-cancel">キャンセル</button>
        </div>
        <input type="hidden" name="thumbnail" value="${escapeAttr(meta.thumbnail || '')}" />
        <input type="hidden" name="authorUrl" value="${escapeAttr(meta.authorUrl || '')}" />
        <input type="hidden" name="excerpt" value="${escapeAttr(meta.excerpt || '')}" />
        <input type="hidden" name="publishedAt" value="${escapeAttr(meta.publishedAt || '')}" />
      </div>`

    preview.querySelector('.add-cancel').addEventListener('click', reset)
    preview.querySelector('.add-confirm').addEventListener('click', () => confirmAdd(url))
  }

  function confirmAdd(url) {
    const get = (n) => preview.querySelector(`[name="${n}"]`).value
    const status = get('status')
    const now = Date.now()
    const record = {
      id: deps.idFromUrl(url),
      url,
      title: get('title').trim(),
      author: get('author').trim(),
      authorUrl: get('authorUrl') || null,
      thumbnail: get('thumbnail') || null,
      excerpt: get('excerpt'),
      publishedAt: get('publishedAt') || null,
      status,
      rating: Number(get('rating')) || 0,
      tags: get('tags').split(',').map((t) => t.trim()).filter(Boolean),
      memo: get('memo').trim(),
      addedAt: now,
      readAt: status === 'read' ? now : null,
    }
    if (onAdd(record)) reset()
  }

  function reset() {
    preview.hidden = true
    preview.innerHTML = ''
    input.value = ''
  }

  function setBusy(b) {
    fetchBtn.disabled = b
    fetchBtn.textContent = b ? '取得中…' : '取得'
  }
}
