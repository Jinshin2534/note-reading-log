import { describe, it, expect } from 'vitest'
import { sanitizeImportedArticles } from './importData.js'

const NOW = 1000

function makeRaw(overrides = {}) {
  return {
    articles: [
      {
        id: 'abc123',
        url: 'https://note.com/user/n/abc123',
        title: 'Test Article',
        author: 'Test Author',
        status: 'toread',
        rating: 3,
        tags: ['tag1', 'tag2'],
        memo: 'memo',
        addedAt: 500,
        readAt: null,
        ...overrides,
      },
    ],
  }
}

describe('sanitizeImportedArticles', () => {
  it('valid payload passes through', () => {
    const result = sanitizeImportedArticles(makeRaw(), NOW)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('abc123')
    expect(result[0].title).toBe('Test Article')
    expect(result[0].status).toBe('toread')
    expect(result[0].rating).toBe(3)
    expect(result[0].addedAt).toBe(500)
  })

  it('throws when articles is not an array', () => {
    expect(() => sanitizeImportedArticles({ articles: 'bad' }, NOW)).toThrow('invalid backup')
  })

  it('throws when payload is not an object', () => {
    expect(() => sanitizeImportedArticles(null, NOW)).toThrow('invalid backup')
    expect(() => sanitizeImportedArticles('string', NOW)).toThrow('invalid backup')
  })

  it('throws when articles key is missing', () => {
    expect(() => sanitizeImportedArticles({}, NOW)).toThrow('invalid backup')
  })

  it('a record missing id but with a valid note url gets an id via idFromUrl', () => {
    const raw = { articles: [{ url: 'https://note.com/user/n/n1a2b3c4' }] }
    const result = sanitizeImportedArticles(raw, NOW)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('n1a2b3c4')
  })

  it('a record with neither id nor url is dropped', () => {
    const raw = { articles: [{ title: 'No id or url' }] }
    const result = sanitizeImportedArticles(raw, NOW)
    expect(result).toHaveLength(0)
  })

  it('invalid status is coerced to toread', () => {
    const result = sanitizeImportedArticles(makeRaw({ status: 'invalid' }), NOW)
    expect(result[0].status).toBe('toread')
  })

  it('valid statuses pass through', () => {
    for (const s of ['toread', 'reading', 'read']) {
      const result = sanitizeImportedArticles(makeRaw({ status: s }), NOW)
      expect(result[0].status).toBe(s)
    }
  })

  it('out-of-range rating is clamped to 0–5', () => {
    const high = sanitizeImportedArticles(makeRaw({ rating: 10 }), NOW)
    expect(high[0].rating).toBe(5)
    const low = sanitizeImportedArticles(makeRaw({ rating: -3 }), NOW)
    expect(low[0].rating).toBe(0)
  })

  it('NaN rating is coerced to 0', () => {
    const result = sanitizeImportedArticles(makeRaw({ rating: NaN }), NOW)
    expect(result[0].rating).toBe(0)
  })

  it('non-array tags becomes empty array', () => {
    const result = sanitizeImportedArticles(makeRaw({ tags: 'notarray' }), NOW)
    expect(result[0].tags).toEqual([])
  })

  it('non-string items in tags are filtered out', () => {
    const result = sanitizeImportedArticles(makeRaw({ tags: ['ok', 123, null, 'also-ok'] }), NOW)
    expect(result[0].tags).toEqual(['ok', 'also-ok'])
  })

  it('missing addedAt uses now', () => {
    const result = sanitizeImportedArticles(makeRaw({ addedAt: undefined }), NOW)
    expect(result[0].addedAt).toBe(NOW)
  })

  it('status read with missing readAt uses now', () => {
    const result = sanitizeImportedArticles(makeRaw({ status: 'read', readAt: undefined }), NOW)
    expect(result[0].readAt).toBe(NOW)
  })

  it('status toread with missing readAt is null', () => {
    const result = sanitizeImportedArticles(makeRaw({ status: 'toread', readAt: undefined }), NOW)
    expect(result[0].readAt).toBeNull()
  })

  it('null records in articles array are skipped', () => {
    const raw = { articles: [null, { id: 'x1', url: '' }] }
    const result = sanitizeImportedArticles(raw, NOW)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('x1')
  })
})
