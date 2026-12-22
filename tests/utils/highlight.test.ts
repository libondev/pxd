import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { grammarLoaders, highlightAll } from '../../src/utils/_internal/highlight.js'

describe('highlightAll', () => {
  afterEach(() => {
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

  it('has a loader for every grammar microlighter ships', () => {
    const shipped = readdirSync(resolve('node_modules/microlighter/dist/grammars'))
      .filter((name) => name.endsWith('.js'))
      .map((name) => name.slice(0, -3))

    expect(Object.keys(grammarLoaders).sort()).toEqual(shipped.sort())
  })
})
