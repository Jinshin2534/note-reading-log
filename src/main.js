import { load, save } from './io/storage.js'
import { filterAndSort, uniqueTags, uniqueAuthors } from './lib/filter.js'
import { renderStats, renderGrid, highlightCard } from './ui/render.js'
import { fetchArticleHtml } from './io/fetchNote.js'
import { parseNoteMetadata } from './lib/parseNote.js'
import { normalizeUrl, idFromUrl, isNoteUrl } from './lib/url.js'
import { addArticle, updateArticle, removeArticle } from './lib/store.js'
import { openEditModal } from './ui/editModal.js'
import { initAddBar } from './ui/addBar.js'
import { initFilterBar } from './ui/filterBar.js'
import { initBackup } from './ui/backup.js'

const state = {
  articles: load(),
  filter: { keyword: '', status: 'all', tag: '', author: '', sortBy: 'added' },
}

const els = {
  stats: document.getElementById('stats'),
  grid: document.getElementById('grid'),
  filterBar: document.getElementById('filter-bar'),
}

function onCardClick(id) {
  const article = state.articles.find((a) => a.id === id)
  if (!article) return
  openEditModal(article, {
    onSave: (patch) => { state.articles = updateArticle(state.articles, id, patch, Date.now()); onDataChanged() },
    onDelete: () => { state.articles = removeArticle(state.articles, id); onDataChanged() },
  })
}

function renderView() {
  renderStats(els.stats, state.articles)
  renderGrid(els.grid, filterAndSort(state.articles, state.filter), onCardClick)
}

let filterBar

function onDataChanged() {
  save(state.articles)
  filterBar.refreshOptions(uniqueTags(state.articles), uniqueAuthors(state.articles))
  renderView()
}

filterBar = initFilterBar(els.filterBar, state, renderView)

initAddBar({
  deps: { fetchArticleHtml, parseNoteMetadata, normalizeUrl, idFromUrl, isNoteUrl },
  onAdd: (record) => {
    const { articles, duplicateId } = addArticle(state.articles, record)
    if (duplicateId) {
      alert('この記事はすでに登録済みです')
      highlightCard(els.grid, duplicateId)
      return false
    }
    state.articles = articles
    onDataChanged()
    return true
  },
})

initBackup({
  getArticles: () => state.articles,
  setArticles: (arr) => { state.articles = arr; onDataChanged() },
})

// 他コンテキスト(拡張ポップアップ)や他タブでlocalStorageが変わったら同期
window.addEventListener('storage', (e) => {
  if (e.key === 'note-reading-log') {
    state.articles = load()
    if (filterBar) filterBar.refreshOptions(uniqueTags(state.articles), uniqueAuthors(state.articles))
    renderView()
  }
})

onDataChanged()

// デバッグ用に公開(手動検証で使用)
window.__noteLog = { state, save, renderView, highlightCard, els }
