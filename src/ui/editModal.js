import { escapeHtml, escapeAttr } from './render.js'

const STATUS = [['toread', 'あとで読む'], ['reading', '読んでる途中'], ['read', '読んだ']]

export function openEditModal(article, { onSave, onDelete }) {
  const root = document.getElementById('modal-root')
  const safeHref = /^https?:\/\//i.test(article.url || '')
  root.innerHTML = `
    <div class="modal-overlay">
      <div class="modal">
        <h2 class="modal-title">${escapeHtml(article.title || '(無題)')}</h2>
        <p class="modal-author">${escapeHtml(article.author || '')}</p>
        ${safeHref
          ? `<a class="modal-link" href="${escapeAttr(article.url)}" target="_blank" rel="noopener noreferrer">記事を開く ↗</a>`
          : `<span class="modal-link-disabled">${escapeHtml(article.url || '')}</span>`}
        <div class="form-row">
          <label>ステータス
            <select name="status">${STATUS.map(([v, l]) => `<option value="${v}"${article.status === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
          </label>
          <label>評価
            <select name="rating">${[0, 1, 2, 3, 4, 5].map((n) => `<option value="${n}"${(article.rating || 0) === n ? ' selected' : ''}>${n === 0 ? '未評価' : '★'.repeat(n)}</option>`).join('')}</select>
          </label>
        </div>
        <label>タグ(カンマ区切り)<input name="tags" value="${escapeAttr((article.tags || []).join(', '))}" /></label>
        <label>感想<textarea name="memo" rows="4">${escapeHtml(article.memo || '')}</textarea></label>
        <div class="modal-actions">
          <button type="button" class="modal-save">保存</button>
          <button type="button" class="modal-delete">削除</button>
          <button type="button" class="modal-cancel">閉じる</button>
        </div>
      </div>
    </div>`

  const close = () => { root.innerHTML = '' }
  const get = (n) => root.querySelector(`[name="${n}"]`).value

  root.querySelector('.modal-overlay').addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) close()
  })
  root.querySelector('.modal-cancel').addEventListener('click', close)
  root.querySelector('.modal-save').addEventListener('click', () => {
    onSave({
      status: get('status'),
      rating: Number(get('rating')) || 0,
      tags: get('tags').split(',').map((t) => t.trim()).filter(Boolean),
      memo: get('memo').trim(),
    })
    close()
  })
  root.querySelector('.modal-delete').addEventListener('click', () => {
    if (confirm('この記事を削除しますか?')) { onDelete(); close() }
  })
}
