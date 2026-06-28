import { describe, it, expect, beforeEach } from 'vitest'
import { load, save } from './storage.js'

beforeEach(() => localStorage.clear())

describe('storage', () => {
  it('save→loadで往復', () => {
    save([{ id: '1', title: 'X' }])
    expect(load()).toEqual([{ id: '1', title: 'X' }])
  })
  it('未設定なら空配列', () => {
    expect(load()).toEqual([])
  })
  it('破損データなら空配列', () => {
    localStorage.setItem('note-reading-log', '{not json')
    expect(load()).toEqual([])
  })
  it('articlesが配列でなければ空配列', () => {
    localStorage.setItem('note-reading-log', JSON.stringify({ version: 1, articles: 'x' }))
    expect(load()).toEqual([])
  })
})
