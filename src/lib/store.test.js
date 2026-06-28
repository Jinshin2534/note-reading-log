import { describe, it, expect } from 'vitest'
import { addArticle, updateArticle, removeArticle, setStatus } from './store.js'

const base = (over = {}) => ({
  id: 'a1', url: 'https://note.com/u/n/a1', title: 'T', author: 'U',
  authorUrl: null, thumbnail: null, excerpt: '', publishedAt: null,
  status: 'toread', rating: 0, tags: [], memo: '', addedAt: 1, readAt: null, ...over,
})

describe('addArticle', () => {
  it('新規追加で duplicateId は null', () => {
    const r = addArticle([], base())
    expect(r.articles).toHaveLength(1)
    expect(r.duplicateId).toBeNull()
  })
  it('URL重複は追加せず duplicateId を返す', () => {
    const existing = [base()]
    const r = addArticle(existing, base({ id: 'a2' }))
    expect(r.articles).toHaveLength(1)
    expect(r.duplicateId).toBe('a1')
  })
  it('ID重複(URLが違っても)は追加せず duplicateId を返す', () => {
    const existing = [base()]
    const r = addArticle(existing, base({ url: 'https://note.com/u/n/other' }))
    expect(r.articles).toHaveLength(1)
    expect(r.duplicateId).toBe('a1')
  })
})

describe('updateArticle', () => {
  it('patchを反映し元配列を変更しない', () => {
    const arr = [base()]
    const out = updateArticle(arr, 'a1', { rating: 5 }, 100)
    expect(out[0].rating).toBe(5)
    expect(arr[0].rating).toBe(0)
  })
  it('read化で readAt をnowにセット', () => {
    const out = updateArticle([base()], 'a1', { status: 'read' }, 999)
    expect(out[0].status).toBe('read')
    expect(out[0].readAt).toBe(999)
  })
  it('既にreadなら readAt を上書きしない', () => {
    const out = updateArticle([base({ status: 'read', readAt: 1 })], 'a1', { memo: 'x' }, 999)
    expect(out[0].readAt).toBe(1)
  })
})

describe('removeArticle', () => {
  it('該当を削除', () => {
    expect(removeArticle([base()], 'a1')).toHaveLength(0)
  })
})

describe('setStatus', () => {
  it('statusを変更しreadAtを更新', () => {
    const out = setStatus([base()], 'a1', 'read', 7)
    expect(out[0].status).toBe('read')
    expect(out[0].readAt).toBe(7)
  })
})
