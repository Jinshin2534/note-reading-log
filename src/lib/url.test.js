import { describe, it, expect } from 'vitest'
import { normalizeUrl, isNoteUrl, idFromUrl } from './url.js'

describe('normalizeUrl', () => {
  it('query/hash/末尾スラッシュを除去する', () => {
    expect(normalizeUrl('https://note.com/foo/n/abc123/?utm_source=x#sec')).toBe('https://note.com/foo/n/abc123')
  })
  it('前後の空白を除去する', () => {
    expect(normalizeUrl('  https://note.com/foo  ')).toBe('https://note.com/foo')
  })
  it('不正URLは例外', () => {
    expect(() => normalizeUrl('not a url')).toThrow()
  })
})

describe('isNoteUrl', () => {
  it('note.com を真と判定', () => {
    expect(isNoteUrl('https://note.com/foo/n/abc')).toBe(true)
  })
  it('サブドメインも真', () => {
    expect(isNoteUrl('https://example.note.com/x')).toBe(true)
  })
  it('他ドメインは偽', () => {
    expect(isNoteUrl('https://example.com/foo')).toBe(false)
  })
  it('不正文字列は偽', () => {
    expect(isNoteUrl('xxx')).toBe(false)
  })
})

describe('idFromUrl', () => {
  it('/n/{id} を抽出', () => {
    expect(idFromUrl('https://note.com/foo/n/abc123')).toBe('abc123')
  })
  it('/n/ が無ければ host+path をサニタイズ', () => {
    expect(idFromUrl('https://note.com/foo/bar')).toBe('note-com-foo-bar')
  })
})
