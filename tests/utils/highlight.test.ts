import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { clearBlocks, grammarLoaders, highlightAll } from '../../src/utils/_internal/highlight.js'

const rangesOf = (highlights: Map<string, Set<Range>>, block: HTMLElement) => {
  const ranges = new Set<Range>()

  for (const group of highlights.values()) {
    for (const range of group) {
      if ((range.startContainer as Text).parentElement === block) {
        ranges.add(range)
      }
    }
  }

  return ranges
}

describe('highlightAll', () => {
  afterEach(() => {
    clearBlocks([
      ...document.querySelectorAll<HTMLElement>('pre > code, .pxd-code-block--line-code'),
    ])
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('registers ranges from the grammar of the block language', async () => {
    const highlights = new Map<string, Set<Range>>()
    class StubHighlight extends Set<Range> {}

    vi.stubGlobal('CSS', { highlights })
    vi.stubGlobal('Highlight', StubHighlight)

    document.body.innerHTML =
      '<pre><code class="language-json">{"city": "San Francisco"}</code></pre>'

    const blocks = await highlightAll()

    expect(blocks).toHaveLength(1)
    expect([...highlights.keys()].sort()).toEqual(['key', 'string'])
  })

  it('highlights shell commands, options and strings', async () => {
    const highlights = new Map<string, Set<Range>>()
    class StubHighlight extends Set<Range> {}

    vi.stubGlobal('CSS', { highlights })
    vi.stubGlobal('Highlight', StubHighlight)

    const code = '$ rg -n "foo" src | head -30'

    document.body.innerHTML = `<pre><code class="language-bash">${code}</code></pre>`

    await highlightAll()

    const tokens = Object.fromEntries(
      [...highlights].map(([category, ranges]) => [
        category,
        [...ranges].map((range) => code.slice(range.startOffset, range.endOffset)),
      ]),
    )

    expect(tokens).toEqual({
      punctuation: ['$'],
      function: ['rg', 'head'],
      constant: ['-n'],
      string: ['"foo"'],
      operator: ['|'],
      numeric: ['-30'],
    })
  })

  it('highlights a diff fence with the git-diff grammar', async () => {
    const highlights = new Map<string, Set<Range>>()
    class StubHighlight extends Set<Range> {}

    vi.stubGlobal('CSS', { highlights })
    vi.stubGlobal('Highlight', StubHighlight)

    document.body.innerHTML =
      '<pre><code class="language-diff">@@ -1 +1 @@\n-old\n+new</code></pre>'

    await highlightAll()

    expect([...highlights.keys()].sort()).toEqual(['deleted', 'inserted', 'numeric'])
  })

  it('keeps ranges of unchanged blocks and refreshes only the changed block', async () => {
    const highlights = new Map<string, Set<Range>>()
    class StubHighlight extends Set<Range> {}

    vi.stubGlobal('CSS', { highlights })
    vi.stubGlobal('Highlight', StubHighlight)

    document.body.innerHTML =
      '<pre><code class="language-json">{"a": 1}</code></pre><pre><code class="language-json">{"b": 2}</code></pre>'

    const blocks = [...document.querySelectorAll<HTMLElement>('pre > code')]
    const first = blocks[0]!
    const second = blocks[1]!

    await highlightAll()

    const firstRanges = rangesOf(highlights, first)
    const secondRanges = rangesOf(highlights, second)

    ;(second.firstChild as Text).data = '{"b": 3}'
    await highlightAll()

    const nextFirst = rangesOf(highlights, first)
    const nextSecond = rangesOf(highlights, second)

    expect(firstRanges.size).toBeGreaterThan(0)
    expect([...nextFirst].every((range) => firstRanges.has(range))).toBe(true)
    expect(nextFirst.size).toBe(firstRanges.size)
    expect(secondRanges.size).toBeGreaterThan(0)
    expect(nextSecond.size).toBeGreaterThan(0)
    expect([...secondRanges].some((range) => nextSecond.has(range))).toBe(false)
  })

  it('clears only the cleared block and drops empty categories', async () => {
    const highlights = new Map<string, Set<Range>>()
    class StubHighlight extends Set<Range> {}

    vi.stubGlobal('CSS', { highlights })
    vi.stubGlobal('Highlight', StubHighlight)

    document.body.innerHTML =
      '<pre><code class="language-json">{"a": 1}</code></pre><pre><code class="language-json">{"b": 2}</code></pre>'

    const blocks = [...document.querySelectorAll<HTMLElement>('pre > code')]
    const first = blocks[0]!
    const second = blocks[1]!

    await highlightAll()

    const secondRanges = rangesOf(highlights, second)

    clearBlocks([first])

    expect(rangesOf(highlights, first).size).toBe(0)
    expect(rangesOf(highlights, second)).toEqual(secondRanges)
    expect(highlights.size).toBeGreaterThan(0)

    clearBlocks([second])

    expect(highlights.size).toBe(0)
  })

  it('clears ranges when a block leaves the document', async () => {
    const highlights = new Map<string, Set<Range>>()
    class StubHighlight extends Set<Range> {}

    vi.stubGlobal('CSS', { highlights })
    vi.stubGlobal('Highlight', StubHighlight)

    document.body.innerHTML =
      '<pre><code class="language-json">{"a": 1}</code></pre><pre><code class="language-json">{"b": 2}</code></pre>'

    const blocks = [...document.querySelectorAll<HTMLElement>('pre > code')]
    const first = blocks[0]!
    const second = blocks[1]!

    await highlightAll()

    const firstRanges = rangesOf(highlights, first)

    second.parentElement?.remove()
    await highlightAll()

    expect(rangesOf(highlights, first)).toEqual(firstRanges)
    expect(rangesOf(highlights, second).size).toBe(0)
  })

  it('has a loader for every grammar microlighter ships', () => {
    // microlighter ships the diff grammar as `git-diff`; the loader key is the fence language
    // (`diff`) every caller actually writes.
    const RENAMED_GRAMMARS: Record<string, string> = { 'git-diff': 'diff' }
    const shipped = readdirSync(resolve('node_modules/microlighter/dist/grammars'))
      .filter((name) => name.endsWith('.js'))
      .map((name) => name.slice(0, -3))
      .map((name) => RENAMED_GRAMMARS[name] ?? name)

    expect(Object.keys(grammarLoaders).sort()).toEqual(shipped.sort())
  })
})
