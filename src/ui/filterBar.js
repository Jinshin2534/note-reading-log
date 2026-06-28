import { escapeHtml, escapeAttr } from './render.js'

const STATUS_TABS = [
  ['all', 'すべて'], ['toread', 'あとで読む'], ['reading', '読んでる途中'], ['read', '読んだ'],
]

export function initFilterBar(container, state, onChange) {
  container.innerHTML = `
    <input id="kw" type="search" placeholder="検索(タイトル・著者・感想・タグ)" />
    <div class="status-tabs">
      ${STATUS_TABS.map(([v, l]) => `<button type="button" data-status="${v}"${state.filter.status === v ? ' class="active"' : ''}>${l}</button>`).join('')}
    </div>
    <select id="tag-select"><option value="">タグ:すべて</option></select>
    <select id="author-select"><option value="">著者:すべて</option></select>
    <select id="sort-select">
      <option value="added">追加日順</option>
      <option value="read">読了日順</option>
      <option value="rating">評価順</option>
    </select>`

  const kw = container.querySelector('#kw')
  kw.value = state.filter.keyword
  kw.addEventListener('input', () => { state.filter.keyword = kw.value; onChange() })

  container.querySelectorAll('.status-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filter.status = btn.dataset.status
      container.querySelectorAll('.status-tabs button').forEach((b) => b.classList.toggle('active', b === btn))
      onChange()
    })
  })

  const tagSel = container.querySelector('#tag-select')
  tagSel.addEventListener('change', () => { state.filter.tag = tagSel.value; onChange() })

  const authorSel = container.querySelector('#author-select')
  authorSel.addEventListener('change', () => { state.filter.author = authorSel.value; onChange() })

  const sortSel = container.querySelector('#sort-select')
  sortSel.value = state.filter.sortBy
  sortSel.addEventListener('change', () => { state.filter.sortBy = sortSel.value; onChange() })

  function fill(sel, allLabel, values, current) {
    sel.innerHTML = `<option value="">${allLabel}</option>` +
      values.map((v) => `<option value="${escapeAttr(v)}">${escapeHtml(v)}</option>`).join('')
    sel.value = values.includes(current) ? current : ''
  }

  function refreshOptions(tags, authors) {
    fill(tagSel, 'タグ:すべて', tags, state.filter.tag)
    fill(authorSel, '著者:すべて', authors, state.filter.author)
    // 選択肢から消えた値はフィルタからも外す
    state.filter.tag = tagSel.value
    state.filter.author = authorSel.value
  }

  return { refreshOptions }
}
