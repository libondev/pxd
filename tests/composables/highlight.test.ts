import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { grammarLoaders } from '../../src/composables/_internal/grammars.js'
import { highlightAll } from '../../src/composables/_internal/highlight.js'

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

  it('has a loader for every grammar microlighter ships', () => {
    const shipped = readdirSync(resolve('node_modules/microlighter/dist/grammars'))
      .filter((name) => name.endsWith('.js'))
      .map((name) => name.slice(0, -3))

    expect(Object.keys(grammarLoaders).sort()).toEqual(shipped.sort())
  })
})
