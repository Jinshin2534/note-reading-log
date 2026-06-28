import { load, save } from './io/storage.js'
import { filterAndSort, uniqueTags, uniqueAuthors } from './lib/filter.js'
import { renderStats, renderGrid, highlightCard } from './ui/render.js'
import { fetchArticleHtml } from './io/fetchNote.js'
import { parseNoteMetadata } from './lib/parseNote.js'
import { normalizeUrl, idFromUrl, isNoteUrl } from './lib/url.js'
import { addArticle } from './lib/store.js'
import { initAddBar } from './ui/addBar.js'
import { initFilterBar } from './ui/filterBar.js'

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
  console.log('card clicked:', id) // Task 10 で編集モーダルに差し替え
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

onDataChanged()

// デバッグ用に公開(手動検証で使用)
window.__noteLog = { state, save, renderView, highlightCard, els }
