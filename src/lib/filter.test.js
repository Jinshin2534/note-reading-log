import { describe, it, expect } from 'vitest'
import { filterAndSort, uniqueTags, uniqueAuthors } from './filter.js'

const a = (over) => ({
  id: '', url: '', title: '', author: '', tags: [], memo: '',
  status: 'toread', rating: 0, addedAt: 0, readAt: null, ...over,
})

const data = [
  a({ id: '1', title: 'Rust入門', author: 'A', tags: ['tech'], status: 'read', rating: 5, addedAt: 10, readAt: 100 }),
  a({ id: '2', title: '料理メモ', author: 'B', tags: ['life'], status: 'toread', rating: 0, addedAt: 20, readAt: null }),
  a({ id: '3', title: 'Go入門', author: 'A', tags: ['tech'], status: 'reading', rating: 3, addedAt: 30, readAt: null }),
]

describe('filterAndSort', () => {
  it('既定はaddedAt降順', () => {
    expect(filterAndSort(data, {}).map((x) => x.id)).toEqual(['3', '2', '1'])
  })
  it('keywordはタイトル等を部分一致', () => {
    expect(filterAndSort(data, { keyword: '入門' }).map((x) => x.id)).toEqual(['3', '1'])
  })
  it('statusで絞り込み', () => {
    expect(filterAndSort(data, { status: 'read' }).map((x) => x.id)).toEqual(['1'])
  })
  it('tagで絞り込み', () => {
    expect(filterAndSort(data, { tag: 'tech' }).map((x) => x.id)).toEqual(['3', '1'])
  })
  it('authorで絞り込み', () => {
    expect(filterAndSort(data, { author: 'A' }).map((x) => x.id)).toEqual(['3', '1'])
  })
  it('sortBy=ratingは評価降順', () => {
    expect(filterAndSort(data, { sortBy: 'rating' }).map((x) => x.id)).toEqual(['1', '3', '2'])
  })
  it('sortBy=readは読了日降順', () => {
    expect(filterAndSort(data, { sortBy: 'read' }).map((x) => x.id)[0]).toBe('1')
  })
  it('元配列を変更しない', () => {
    const copy = [...data]
    filterAndSort(data, { sortBy: 'rating' })
    expect(data).toEqual(copy)
  })
})

describe('uniqueTags / uniqueAuthors', () => {
  it('タグを昇順ユニーク', () => {
    expect(uniqueTags(data)).toEqual(['life', 'tech'])
  })
  it('著者を昇順ユニーク', () => {
    expect(uniqueAuthors(data)).toEqual(['A', 'B'])
  })
})
