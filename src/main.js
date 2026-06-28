import { load, save } from './io/storage.js'
import { filterAndSort } from './lib/filter.js'
import { renderStats, renderGrid, highlightCard } from './ui/render.js'

const state = {
  articles: load(),
  filter: { keyword: '', status: 'all', tag: '', author: '', sortBy: 'added' },
}

const els = {
  stats: document.getElementById('stats'),
  grid: document.getElementById('grid'),
}

function onCardClick(id) {
  console.log('card clicked:', id) // Task 10 で編集モーダルに差し替え
}

function renderView() {
  renderStats(els.stats, state.articles)
  renderGrid(els.grid, filterAndSort(state.articles, state.filter), onCardClick)
}

renderView()

// デバッグ用に公開(手動検証で使用)
window.__noteLog = { state, save, renderView, highlightCard, els }
