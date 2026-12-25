import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import CodeBlock from '../../src/components/code-block/index.vue'
import {
  HIGHLIGHT_DELAY,
  MAX_HIGHLIGHT_LENGTH,
} from '../../src/composables/_internal/use-code-highlight.js'
import { clearBlocks, highlightBlocks } from '../../src/utils/_internal/highlight.js'

vi.mock('../../src/utils/_internal/highlight.js', () => ({
  clearBlocks: vi.fn(),
  highlightBlocks: vi.fn(() => Promise.resolve()),
}))

describe('code-block', () => {
  it('renders the code as the only node inside pre > code', () => {
    const code = 'const a = 1\nconst b = 2'
    const wrapper = mount(CodeBlock, { props: { content: code, language: 'ts' } })

    const pre = wrapper.get('pre')
    const element = wrapper.get('pre > code')

    expect(pre.element.childNodes.length).toBe(1)
    expect(pre.element.textContent).toBe(code)
    expect(element.element.childNodes.length).toBe(1)
    expect(element.classes()).toContain('language-ts')
    expect(wrapper.attributes('data-code-block')).toBeDefined()

    wrapper.unmount()
  })

  it('omits the language class without a language', () => {
    const wrapper = mount(CodeBlock, { props: { content: 'plain' } })

    expect(
      wrapper
        .get('code')
        .classes()
        .some((name) => name.startsWith('language-')),
    ).toBe(false)

    wrapper.unmount()
  })

  it('drops the language class above the highlight length limit', () => {
    const wrapper = mount(CodeBlock, {
      props: { content: 'x'.repeat(MAX_HIGHLIGHT_LENGTH + 1), language: 'ts' },
    })

    expect(wrapper.get('code').classes()).not.toContain('language-ts')

    wrapper.unmount()
  })

  it('renders one line row with a clickable number per line', () => {
    const wrapper = mount(CodeBlock, {
      props: { content: 'a\nb\nc', language: 'ts', lineNumbers: true },
    })

    const rows = wrapper.findAll('.pxd-code-block--line')

    expect(rows.length).toBe(3)
    expect(rows[0].find('.pxd-code-block--line-number').text()).toBe('1')
    expect(rows[2].find('.pxd-code-block--line-number').text()).toBe('3')
    expect(rows[0].get('code').text()).toBe('a')
    expect(rows[0].get('code').classes()).toContain('language-ts')

    wrapper.unmount()
  })

  it('wraps long lines only when wrap is enabled', async () => {
    const wrapper = mount(CodeBlock, { props: { content: 'a very long line' } })

    expect(wrapper.get('code').classes()).not.toContain('whitespace-pre-wrap')
    expect(wrapper.get('pre').classes()).toContain('w-max')

    await wrapper.setProps({ wrap: true })

    expect(wrapper.get('code').classes()).toContain('whitespace-pre-wrap')
    expect(wrapper.get('pre').classes()).toContain('w-full')
    expect(wrapper.get('pre').classes()).not.toContain('w-max')

    wrapper.unmount()
  })

  it('wraps line rows from the top when wrap is enabled', () => {
    const wrapper = mount(CodeBlock, {
      props: { content: 'a long line\nb', lineNumbers: true, wrap: true },
    })

    const rows = wrapper.findAll('.pxd-code-block--line')

    expect(rows.length).toBe(2)

    for (const row of rows) {
      expect(row.classes()).toContain('items-start')
      expect(row.classes()).not.toContain('h-5')
      expect(row.get('code').classes()).toContain('whitespace-pre-wrap')
    }

    wrapper.unmount()
  })

  it('marks highlighted, added and removed lines', () => {
    const wrapper = mount(CodeBlock, {
      props: {
        content: 'a\nb\nc\nd',
        highlightedLines: [2],
        addedLines: [3],
        removedLines: [4],
      },
    })

    const rows = wrapper.findAll('.pxd-code-block--line')

    expect(rows[0].attributes('data-highlighted')).toBeUndefined()
    expect(rows[1].attributes('data-highlighted')).toBe('true')
    expect(rows[2].attributes('data-added')).toBe('true')
    expect(rows[3].attributes('data-removed')).toBe('true')

    wrapper.unmount()
  })

  it('toggles the line anchor in the URL from the line number', async () => {
    const wrapper = mount(CodeBlock, {
      props: { content: 'a\nb\nc', lineNumbers: true },
      attachTo: document.body,
    })

    const rows = wrapper.findAll('.pxd-code-block--line')
    const buttons = wrapper.findAll('.pxd-code-block--line-number')

    await buttons[1].trigger('click')

    expect(window.location.hash).toMatch(/-L2$/)
    expect(rows[1].attributes('data-active')).toBe('true')

    await buttons[1].trigger('click')

    expect(window.location.hash).toBe('')
    expect(rows[1].attributes('data-active')).toBeUndefined()

    wrapper.unmount()
  })

  it('renders the title header with the switcher and the copy button', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.resolve() },
    })

    const wrapper = mount(CodeBlock, {
      props: {
        content: 'a',
        heading: 'Table.jsx',
        switcher: {
          options: [
            { label: 'JavaScript', value: 'js' },
            { label: 'TypeScript', value: 'ts' },
          ],
          value: 'js',
        },
      },
    })

    const header = wrapper.get('.pxd-code-block--header')

    expect(header.text()).toContain('Table.jsx')
    expect(header.find('select').exists()).toBe(true)
    expect(wrapper.find('[role="tab"]').exists()).toBe(false)
    expect(header.find('[data-copy-button]').exists()).toBe(true)
    expect(header.find('select').element.selectedOptions[0].value).toBe('js')

    await wrapper.get('select').setValue('ts')

    expect(wrapper.emitted('switcher-change')?.[0]).toEqual(['ts'])

    wrapper.unmount()
  })

  it('emits switcher-change from the tab bar', async () => {
    const wrapper = mount(CodeBlock, {
      props: {
        content: 'a',
        switcher: {
          options: [
            { label: 'JavaScript', value: 'js' },
            { label: 'TypeScript', value: 'ts' },
          ],
          value: 'js',
        },
        switcherMode: 'tabs',
      },
    })

    const tabsEls = wrapper.findAll('[role="tab"]')

    expect(tabsEls.length).toBe(2)
    expect(tabsEls[0].attributes('aria-selected')).toBe('true')
    expect(wrapper.find('.pxd-code-block--header').exists()).toBe(false)
    expect(wrapper.find('select').exists()).toBe(false)

    await tabsEls[1].trigger('click')

    expect(wrapper.emitted('switcher-change')?.[0]).toEqual(['ts'])

    wrapper.unmount()
  })

  it('renders the copy button without a header in tabs mode', () => {
    const wrapper = mount(CodeBlock, {
      props: {
        content: 'a',
        copyBtn: 'always',
        switcher: {
          options: [
            { label: 'JavaScript', value: 'js' },
            { label: 'TypeScript', value: 'ts' },
          ],
          value: 'js',
        },
        switcherMode: 'tabs',
      },
    })

    expect(wrapper.find('.pxd-code-block--header').exists()).toBe(false)
    expect(wrapper.find('[data-copy-button]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('emits copy with the raw code', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.resolve() },
    })

    const wrapper = mount(CodeBlock, { props: { content: 'npm run build' } })

    await wrapper.get('[data-copy-button]').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('copy')?.[0]).toEqual(['npm run build'])

    wrapper.unmount()
  })

  it('highlights every mounted block in a single run', async () => {
    vi.mocked(highlightBlocks).mockClear()
    vi.stubGlobal('CSS', { highlights: new Map() })
    vi.stubGlobal('Highlight', class {})

    const first = mount(CodeBlock, { props: { content: 'const a = 1', language: 'ts' } })
    const second = mount(CodeBlock, { props: { content: 'const b = 2', language: 'ts' } })
    const firstCode = first.get('pre > code').element
    const secondCode = second.get('pre > code').element

    await new Promise((resolve) => setTimeout(resolve, HIGHLIGHT_DELAY + 10))

    const targets = vi.mocked(highlightBlocks).mock.calls[0]?.[0] as HTMLElement[]

    expect(highlightBlocks).toHaveBeenCalledTimes(1)
    expect(targets).toHaveLength(2)
    expect(targets).toEqual(expect.arrayContaining([firstCode, secondCode]))

    first.unmount()
    second.unmount()
    vi.unstubAllGlobals()
  })

  it('splits a large highlight run across idle slices', async () => {
    vi.mocked(highlightBlocks).mockClear()
    vi.stubGlobal('CSS', { highlights: new Map() })
    vi.stubGlobal('Highlight', class {})

    const idleCallbacks: (() => void)[] = []
    const requestIdle = vi.fn((callback: IdleRequestCallback) => {
      idleCallbacks.push(() => callback({ didTimeout: false, timeRemaining: () => 0 }))
      return idleCallbacks.length
    })

    vi.stubGlobal('requestIdleCallback', requestIdle)

    const wrappers = Array.from({ length: 10 }, (_, index) =>
      mount(CodeBlock, { props: { content: `const a = ${index}`, language: 'ts' } }),
    )
    const codes = wrappers.map((wrapper) => wrapper.get('pre > code').element)

    await new Promise((resolve) => setTimeout(resolve, HIGHLIGHT_DELAY + 10))
    await flushPromises()

    expect(highlightBlocks).toHaveBeenCalledTimes(1)
    expect(vi.mocked(highlightBlocks).mock.calls[0]?.[0]).toEqual(codes.slice(0, 8))
    expect(requestIdle).toHaveBeenCalledTimes(1)

    idleCallbacks.shift()!()
    await flushPromises()

    expect(highlightBlocks).toHaveBeenCalledTimes(2)
    expect(vi.mocked(highlightBlocks).mock.calls[1]?.[0]).toEqual(codes.slice(8, 10))

    wrappers.forEach((wrapper) => wrapper.unmount())
    vi.unstubAllGlobals()
  })

  it('coalesces rapid content changes into one run', async () => {
    vi.mocked(highlightBlocks).mockClear()
    vi.stubGlobal('CSS', { highlights: new Map() })
    vi.stubGlobal('Highlight', class {})

    const wrapper = mount(CodeBlock, { props: { content: 'const a = 0', language: 'ts' } })
    const code = wrapper.get('pre > code').element

    for (let index = 1; index <= 5; index++) {
      await wrapper.setProps({ content: `const a = ${index}` })
    }

    await new Promise((resolve) => setTimeout(resolve, HIGHLIGHT_DELAY + 10))

    expect(highlightBlocks).toHaveBeenCalledTimes(1)
    expect(vi.mocked(highlightBlocks).mock.calls[0]?.[0]).toEqual([code])

    wrapper.unmount()
    vi.unstubAllGlobals()
  })

  it('does not scan when the block has no language', async () => {
    vi.mocked(highlightBlocks).mockClear()
    vi.stubGlobal('CSS', { highlights: new Map() })
    vi.stubGlobal('Highlight', class {})

    const wrapper = mount(CodeBlock, { props: { content: 'plain' } })
    await wrapper.setProps({ content: 'plain text' })

    await new Promise((resolve) => setTimeout(resolve, HIGHLIGHT_DELAY + 10))

    expect(highlightBlocks).not.toHaveBeenCalled()

    wrapper.unmount()
    vi.unstubAllGlobals()
  })

  it('clears its ranges when the language is removed', async () => {
    vi.mocked(highlightBlocks).mockClear()
    vi.mocked(clearBlocks).mockClear()
    vi.stubGlobal('CSS', { highlights: new Map() })
    vi.stubGlobal('Highlight', class {})

    const wrapper = mount(CodeBlock, { props: { content: 'const a = 1', language: 'ts' } })
    const code = wrapper.get('pre > code').element

    await new Promise((resolve) => setTimeout(resolve, HIGHLIGHT_DELAY + 10))
    expect(highlightBlocks).toHaveBeenCalledTimes(1)

    vi.mocked(highlightBlocks).mockClear()
    vi.mocked(clearBlocks).mockClear()

    await wrapper.setProps({ language: undefined })
    await new Promise((resolve) => setTimeout(resolve, HIGHLIGHT_DELAY + 10))

    expect(highlightBlocks).not.toHaveBeenCalled()
    expect(vi.mocked(clearBlocks).mock.calls.map((call) => [...call[0]])).toEqual([[code]])

    wrapper.unmount()
    vi.unstubAllGlobals()
  })

  it('clears its elements when unmounted', async () => {
    vi.mocked(highlightBlocks).mockClear()
    vi.mocked(clearBlocks).mockClear()
    vi.stubGlobal('CSS', { highlights: new Map() })
    vi.stubGlobal('Highlight', class {})

    const wrapper = mount(CodeBlock, { props: { content: 'const a = 1', language: 'ts' } })
    const code = wrapper.get('pre > code').element

    await new Promise((resolve) => setTimeout(resolve, HIGHLIGHT_DELAY + 10))
    expect(highlightBlocks).toHaveBeenCalledTimes(1)

    vi.mocked(clearBlocks).mockClear()
    wrapper.unmount()
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(vi.mocked(clearBlocks).mock.calls.map((call) => [...call[0]])).toEqual([[code]])
    vi.unstubAllGlobals()
  })
})
