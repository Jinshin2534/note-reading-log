import { queryActiveTab, sendMessageToTab, openExtPage } from './ext.js'
import { load, save } from '../src/io/storage.js'
import { addArticle } from '../src/lib/store.js'
import { idFromUrl } from '../src/lib/url.js'
import { escapeAttr } from '../src/ui/render.js'

const statusLine = document.getElementById('status-line')
const formArea = document.getElementById('form-area')
document.getElementById('open-list').addEventListener('click', () => {
  openExtPage('app.html')
  window.close()
})

init()

async function init() {
  let meta
  try {
    const tab = await queryActiveTab()
    meta = await sendMessageToTab(tab.id, { type: 'getArticle' })
  } catch {
    meta = null
  }
  if (!meta || !meta.url) {
    statusLine.textContent = 'note記事のページで開いてください。'
    statusLine.classList.add('error')
    return
  }
  showForm(meta)
}

function showForm(meta) {
  statusLine.textContent = 'この記事を記録'
  formArea.hidden = false
  formArea.innerHTML = `
    <div class="pf">
      ${meta.thumbnail ? `<img class="thumb" src="${escapeAttr(meta.thumbnail)}" alt="" />` : ''}
      <label>タイトル<input name="title" value="${escapeAttr(meta.title || '')}" /></label>
      <label>著者<input name="author" value="${escapeAttr(meta.author || '')}" /></label>
      <div class="row">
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
      <div class="actions">
        <button class="save" type="button">記録</button>
      </div>
    </div>`

  formArea.querySelector('.save').addEventListener('click', () => saveRecord(meta))
}

function saveRecord(meta) {
  const get = (n) => formArea.querySelector(`[name="${n}"]`).value
  let id
  try {
    id = idFromUrl(meta.url)
  } catch {
    statusLine.textContent = 'URLが正しくありません。'
    statusLine.classList.add('error')
    return
  }
  const status = get('status')
  const now = Date.now()
  const record = {
    id,
    url: meta.url,
    title: get('title').trim(),
    author: get('author').trim(),
    authorUrl: meta.authorUrl || null,
    thumbnail: meta.thumbnail || null,
    excerpt: meta.excerpt || '',
    publishedAt: meta.publishedAt || null,
    status,
    rating: Number(get('rating')) || 0,
    tags: get('tags').split(',').map((t) => t.trim()).filter(Boolean),
    memo: get('memo').trim(),
    addedAt: now,
    readAt: status === 'read' ? now : null,
  }
  const { articles, duplicateId } = addArticle(load(), record)
  if (duplicateId) {
    statusLine.textContent = 'この記事はすでに登録済みです。'
    return
  }
  save(articles)
  formArea.hidden = true
  statusLine.textContent = ''
  statusLine.classList.remove('error')
  const done = document.createElement('div')
  done.className = 'done'
  done.textContent = '記録しました ✓'
  statusLine.replaceWith(done)
}
