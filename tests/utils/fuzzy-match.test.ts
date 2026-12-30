import { describe, expect, it } from 'vite-plus/test'
import { getFuzzyMatchScore, isFuzzyMatch } from '../../src/utils/fuzzy-match'

describe('isFuzzyMatch', () => {
  it('treats an empty or blank search as matching everything', () => {
    expect(isFuzzyMatch('anything', '')).toBe(true)
    expect(isFuzzyMatch('', '')).toBe(true)
    expect(isFuzzyMatch('anything', '   ')).toBe(true)
    expect(isFuzzyMatch('anything', '\t\n')).toBe(true)
  })

  it('matches case-insensitively and trims the search', () => {
    expect(isFuzzyMatch('Foo Bar', 'foo')).toBe(true)
    expect(isFuzzyMatch('foo bar', '  FOO  ')).toBe(true)
    expect(isFuzzyMatch('', 'a')).toBe(false)
  })

  it('matches after stripping whitespace from both sides', () => {
    expect(isFuzzyMatch('foo bar', 'obar')).toBe(true)
    expect(isFuzzyMatch('foo bar', 'f o o')).toBe(true)
    expect(isFuzzyMatch('foobar', 'foo bar')).toBe(true)
    expect(isFuzzyMatch('a\u00a0b', 'ab')).toBe(true)
    expect(isFuzzyMatch('a\tb\nc', 'abc')).toBe(true)
  })

  it('matches equal, prefix, contained and ordered subsequence text', () => {
    expect(isFuzzyMatch('hello', 'hello')).toBe(true)
    expect(isFuzzyMatch('hello world', 'hello')).toBe(true)
    expect(isFuzzyMatch('say hello', 'hello')).toBe(true)
    expect(isFuzzyMatch('a-b-c', 'abc')).toBe(true)
  })

  it('rejects out-of-order letters and needles longer than the haystack', () => {
    expect(isFuzzyMatch('abc', 'cba')).toBe(false)
    expect(isFuzzyMatch('ab', 'abc')).toBe(false)
    expect(isFuzzyMatch('ab', 'a b')).toBe(true)
  })

  it('falls back to keywords when the text misses', () => {
    expect(isFuzzyMatch('alpha', 'beta', ['beta'])).toBe(true)
    expect(isFuzzyMatch('beta', 'beta', ['alpha'])).toBe(true)
    expect(isFuzzyMatch('alpha', 'gamma', ['beta', 'gamma two'])).toBe(true)
    expect(isFuzzyMatch('alpha', 'gamma', ['beta'])).toBe(false)
    expect(isFuzzyMatch('', 'beta', ['beta'])).toBe(true)
    expect(isFuzzyMatch('alpha', 'beta', [])).toBe(false)
  })

  it('keeps matching long text beyond the cache length', () => {
    const long = 'Session '.repeat(40) + 'needle'

    expect(long.length).toBeGreaterThan(128)
    expect(isFuzzyMatch(long, 'needle')).toBe(true)
    expect(isFuzzyMatch(long, 'needle')).toBe(true)
    expect(isFuzzyMatch(long, 'missing')).toBe(false)
  })

  it('gives the same answer across repeated and changing searches', () => {
    const labels = ['Alpha session', 'Beta report', 'gamma footer']

    for (let round = 0; round < 3; round++) {
      expect(labels.filter((label) => isFuzzyMatch(label, 'session'))).toEqual(['Alpha session'])
      expect(labels.filter((label) => isFuzzyMatch(label, 'BETA'))).toEqual(['Beta report'])
      expect(labels.filter((label) => isFuzzyMatch(label, 'session'))).toEqual(['Alpha session'])
      expect(labels.filter((label) => isFuzzyMatch(label, 'zzz'))).toEqual([])
    }
  })

  it('keeps working after more distinct labels than the cache holds', () => {
    const labels = Array.from({ length: 5000 }, (_, i) => `Session number ${i} report`)

    expect(isFuzzyMatch(labels[0], 'report')).toBe(true)
    expect(labels.filter((label) => isFuzzyMatch(label, 'number 4999'))).toEqual([
      'Session number 4999 report',
    ])
    expect(isFuzzyMatch('Session number 0 report', 'number 0')).toBe(true)
    expect(isFuzzyMatch('Session 1234 report', 'nope')).toBe(false)
  })

  it('keeps answers correct after the haystack cache overflows', () => {
    const labels = Array.from({ length: 33000 }, (_, i) => `Session number ${i} report`)

    for (const label of labels) {
      isFuzzyMatch(label, 'session')
    }

    expect(isFuzzyMatch(labels[0], 'number 0')).toBe(true)
    expect(isFuzzyMatch('Session number 32999 report', 'number 32999')).toBe(true)
    expect(isFuzzyMatch('Session number 12345 report', 'number 12345')).toBe(true)
    expect(isFuzzyMatch('Session number 12345 report', 'missing')).toBe(false)
    expect(isFuzzyMatch('Session number 12345 report', 'number 12345')).toBe(true)
  })
})

describe('getFuzzyMatchScore', () => {
  it('returns 0 for an empty or blank search', () => {
    expect(getFuzzyMatchScore('anything', '')).toBe(0)
    expect(getFuzzyMatchScore('anything', '   ')).toBe(0)
    expect(getFuzzyMatchScore('', 'a')).toBe(0)
  })

  it('scores an exact match as 1000', () => {
    expect(getFuzzyMatchScore('hello', 'hello')).toBe(1000)
    expect(getFuzzyMatchScore('Hello', '  HELLO ')).toBe(1000)
  })

  it('scores contiguous matches at least 700 and below 1000', () => {
    for (const [text, search] of [
      ['hello world', 'hello'],
      ['say hello', 'hello'],
      ['xhello', 'hello'],
    ] as const) {
      const score = getFuzzyMatchScore(text, search)

      expect(score).toBeGreaterThanOrEqual(700)
      expect(score).toBeLessThan(1000)
    }
  })

  it('scores an ordered subsequence at least 200 and below 700', () => {
    const score = getFuzzyMatchScore('a-b-c', 'abc')

    expect(score).toBeGreaterThanOrEqual(200)
    expect(score).toBeLessThan(700)
  })

  it('returns 0 when nothing matches', () => {
    expect(getFuzzyMatchScore('abc', 'cba')).toBe(0)
    expect(getFuzzyMatchScore('ab', 'abc')).toBe(0)
  })

  it('falls back to the whitespace-stripped form when the lower form does not match', () => {
    expect(getFuzzyMatchScore('foobar', 'foo bar')).toBe(1000)
  })

  it('returns the highest score across the text and keywords', () => {
    const exactKeyword = getFuzzyMatchScore('say hello', 'hello', ['hello'])
    const lowKeyword = getFuzzyMatchScore('hello', 'hello', ['nope'])
    const onlyKeyword = getFuzzyMatchScore('nothing', 'beta', ['beta report'])

    expect(exactKeyword).toBe(1000)
    expect(lowKeyword).toBe(1000)
    expect(onlyKeyword).toBeGreaterThanOrEqual(700)
    expect(getFuzzyMatchScore('abc', 'cba', ['nope', 'also nope'])).toBe(0)
  })

  it('keeps the same score across repeated searches and long text', () => {
    const long = 'Session '.repeat(40) + 'needle'

    expect(getFuzzyMatchScore(long, 'needle')).toBe(getFuzzyMatchScore(long, 'needle'))
    expect(getFuzzyMatchScore('foobar', 'foo bar')).toBe(getFuzzyMatchScore('foobar', 'foo bar'))
    expect(getFuzzyMatchScore('other', 'foo bar')).toBe(0)
  })
})
