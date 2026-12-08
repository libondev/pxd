import type { TraceSpan } from '../../src/components/trace/types'
import type { ComponentValue } from '../../src/types/shared/props'
import { describe, expect, it, vi } from 'vite-plus/test'
import { shallowRef } from 'vue'
import { useTrace } from '../../src/composables/_internal/use-trace'
import { useSetupWrapper } from '../helpers/setup'

const data: TraceSpan[] = [
  {
    value: 'root',
    label: 'GET /',
    start: 0,
    duration: 1000,
    children: [
      { value: 'css', label: 'app.css', start: 20, duration: 100 },
      { value: 'js', label: 'app.js', start: 140, duration: 400 },
    ],
  },
  { value: 'font', label: 'font.woff2', start: 900, duration: 200 },
]

function setup(options: { expanded?: string[]; columns?: number } = {}) {
  const expanded = shallowRef<ComponentValue[]>(options.expanded ?? [])
  // A parent that honours the request, so an expand shows its children on the next read.
  const onExpand = vi.fn((key: ComponentValue, next: boolean) => {
    expanded.value = next
      ? [...expanded.value, key]
      : expanded.value.filter((other) => other !== key)
  })
  const onSelect = vi.fn()
  const container = document.createElement('div')

  document.body.append(container)

  const trace = useSetupWrapper(() =>
    useTrace({
      data: () => data,
      expanded,
      columns: options.columns ?? 2,
      container: () => container,
      onExpand,
      onSelect,
    }),
  )

  return {
    ...trace,
    onExpand,
    onSelect,
    container,
    collapseAll: () => {
      expanded.value = []
    },
  }
}

/** A keydown the way the container hears its own: the container is the target. */
function press(container: HTMLElement, key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })

  Object.defineProperty(event, 'target', { value: container })

  return event
}

describe('useTrace rows', () => {
  it('shows the top level only, with a place among its siblings', () => {
    const { rows, unmount } = setup()

    expect(rows.value.map((row) => row.key)).toEqual(['root', 'font'])
    expect(rows.value.map((row) => row.level)).toEqual([1, 1])
    expect(rows.value.map((row) => [row.posinset, row.setsize])).toEqual([
      [1, 2],
      [2, 2],
    ])
    expect(rows.value[0].hasChildren).toBe(true)

    unmount()
  })

  it('shows the children of an expanded span, with their own level and place', () => {
    const { rows, unmount } = setup({ expanded: ['root'] })

    expect(rows.value.map((row) => row.key)).toEqual(['root', 'css', 'js', 'font'])
    expect(rows.value.map((row) => row.level)).toEqual([1, 2, 2, 1])
    expect(rows.value.map((row) => [row.posinset, row.setsize])).toEqual([
      [1, 2],
      [1, 2],
      [2, 2],
      [2, 2],
    ])
    expect(rows.value.map((row) => row.index)).toEqual([0, 1, 2, 3])

    unmount()
  })
})

describe('useTrace keyboard', () => {
  it('moves down and up between rows, without wrapping', () => {
    const { active, container, onKeydown, unmount } = setup({ expanded: ['root'] })

    onKeydown(press(container, 'ArrowDown'))
    expect(active.value?.key).toBe('root')
    onKeydown(press(container, 'ArrowDown'))
    expect(active.value?.key).toBe('css')
    onKeydown(press(container, 'ArrowUp'))
    expect(active.value?.key).toBe('root')
    onKeydown(press(container, 'ArrowUp'))
    expect(active.value?.key).toBe('root')

    unmount()
  })

  it('jumps to the first and the last row with Home and End', () => {
    const { active, container, onKeydown, unmount } = setup({ expanded: ['root'] })

    onKeydown(press(container, 'End'))
    expect(active.value?.key).toBe('font')
    onKeydown(press(container, 'Home'))
    expect(active.value?.key).toBe('root')

    unmount()
  })

  it('opens a closed span with Right before walking into its cells', () => {
    const { activeColumn, container, onExpand, onKeydown, unmount } = setup()

    onKeydown(press(container, 'ArrowDown'))
    onKeydown(press(container, 'ArrowRight'))
    expect(onExpand).toHaveBeenCalledWith('root', true)
    expect(activeColumn.value).toBe(0)

    onExpand.mockClear()
    onKeydown(press(container, 'ArrowRight'))
    expect(onExpand).not.toHaveBeenCalled()
    expect(activeColumn.value).toBe(1)
    onKeydown(press(container, 'ArrowRight'))
    expect(activeColumn.value).toBe(2)
    onKeydown(press(container, 'ArrowRight'))
    expect(activeColumn.value).toBe(2)

    unmount()
  })

  it('backs out of the cells with Left, then closes an open span, then climbs to the parent', () => {
    const { active, activeColumn, container, onExpand, onKeydown, unmount } = setup({
      expanded: ['root'],
    })

    onKeydown(press(container, 'ArrowDown'))
    onKeydown(press(container, 'ArrowDown'))
    expect(active.value?.key).toBe('css')

    onKeydown(press(container, 'ArrowRight'))
    onKeydown(press(container, 'ArrowLeft'))
    expect(activeColumn.value).toBe(0)
    // A leaf has nothing to close, so Left climbs to its parent.
    onKeydown(press(container, 'ArrowLeft'))
    expect(active.value?.key).toBe('root')

    onExpand.mockClear()
    onKeydown(press(container, 'ArrowLeft'))
    expect(onExpand).toHaveBeenCalledWith('root', false)

    unmount()
  })

  it('selects the active row with Enter and Space', () => {
    const { container, onKeydown, onSelect, unmount } = setup()

    onKeydown(press(container, 'Enter'))
    expect(onSelect).toHaveBeenCalledWith('root')
    // The first press lands on the first row, the way focus does before it.
    onKeydown(press(container, 'ArrowDown'))
    onKeydown(press(container, 'ArrowDown'))
    onKeydown(press(container, ' '))
    expect(onSelect).toHaveBeenLastCalledWith('font')

    unmount()
  })

  it('moves a page at a time, ten rows without a measured container', () => {
    const { active, container, onKeydown, unmount } = setup({ expanded: ['root', 'css', 'js'] })

    onKeydown(press(container, 'PageDown'))
    expect(active.value?.key).toBe('root')
    onKeydown(press(container, 'PageDown'))
    expect(active.value?.key).toBe('font')
    onKeydown(press(container, 'PageUp'))
    expect(active.value?.key).toBe('root')

    unmount()
  })

  it('jumps to the next row whose label starts with the typed text', () => {
    const { active, container, onKeydown, unmount } = setup({ expanded: ['root'] })

    onKeydown(press(container, 'f'))
    expect(active.value?.key).toBe('font')

    unmount()
  })

  it('leaves a key pressed inside a row alone', () => {
    const { active, container, onKeydown, unmount } = setup({ expanded: ['root'] })
    const inside = document.createElement('a')
    const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })

    container.append(inside)
    Object.defineProperty(event, 'target', { value: inside })

    onKeydown(event)
    expect(active.value).toBeUndefined()

    unmount()
  })

  it('moves the column to the ends of the row, or the trace, with Ctrl held', () => {
    const { active, activeColumn, container, onKeydown, unmount } = setup({ expanded: ['root'] })

    onKeydown(press(container, 'ArrowDown'))
    onKeydown(press(container, 'ArrowDown'))
    onKeydown(press(container, 'ArrowRight'))
    expect(activeColumn.value).toBe(1)

    onKeydown(press(container, 'End', { ctrlKey: true }))
    expect(active.value?.key).toBe('font')
    expect(activeColumn.value).toBe(1)

    onKeydown(press(container, 'Home', { ctrlKey: true }))
    expect(active.value?.key).toBe('root')
    expect(activeColumn.value).toBe(1)

    unmount()
  })
})

describe('useTrace reveal', () => {
  it('opens every ancestor of a span and makes it the active row', () => {
    const { active, onExpand, reveal, unmount } = setup()

    reveal('js')
    expect(onExpand).toHaveBeenCalledWith('root', true)
    expect(active.value?.key).toBe('js')

    unmount()
  })
})

describe('useTrace reveal and collapse', () => {
  it('lets a revealed row arrive, and still resets it when the span closes later', async () => {
    const { active, collapseAll, reveal, unmount } = setup({ expanded: [] })

    reveal('js')
    await Promise.resolve()
    expect(active.value?.key).toBe('js')

    // The parent closes everything: the row is gone, so the active row climbs back out.
    collapseAll()
    await Promise.resolve()
    expect(active.value?.key).toBe('root')

    unmount()
  })

  it('leaves no active row when the parent never opens the span it was revealed in', async () => {
    const container = document.createElement('div')
    const trace = useSetupWrapper(() =>
      useTrace({
        data: () => data,
        expanded: () => [],
        columns: 2,
        container: () => container,
        // A parent that refuses every request.
        onExpand: () => {},
      }),
    )

    trace.reveal('js')
    await Promise.resolve()

    // The row never showed, so nothing should claim to be on it.
    expect(trace.active.value).toBeUndefined()

    trace.unmount()
  })
})
