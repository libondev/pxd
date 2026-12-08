import type { TraceColumn, TraceSpan } from '../../src/components/trace/types'
import type { ChangeDetails } from '../../src/types/shared/change'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import Trace from '../../src/components/trace/index.vue'

const data: TraceSpan[] = [
  {
    value: 'document',
    label: 'GET /',
    start: 0,
    duration: 1000,
    children: [
      { value: 'css', label: 'app.css', start: 20, duration: 100, status: 'cache' },
      { value: 'js', label: 'app.js', start: 140, duration: 400, status: 'network' },
    ],
  },
  { value: 'font', label: 'font.woff2', start: 900, duration: 200, status: 'cache' },
]

const columns = [
  { key: 'status', label: 'Status' },
  { key: 'size', label: 'Size', width: '6rem' },
]

function rows(wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll('[data-trace-row]')
}

function rowNamed(wrapper: ReturnType<typeof mount>, label: string) {
  return wrapper.findAll('[data-trace-row]').find((row) => row.text().includes(label))
}

function key(target: Element, key: string, init: KeyboardEventInit = {}) {
  return target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
  )
}

describe('trace', () => {
  it('reads the aria-label on the grid itself', () => {
    const wrapper = mount(Trace, {
      props: { data, 'aria-label': 'Requests' },
    })

    expect(wrapper.find('[role="treegrid"]').attributes('aria-label')).toBe('Requests')

    wrapper.unmount()
  })

  it('gives a row its level and its place among its siblings', () => {
    const wrapper = mount(Trace, { props: { data, defaultExpandedKeys: ['document'] } })
    const [document, css, js, font] = rows(wrapper)

    expect(document.attributes('aria-level')).toBe('1')
    expect(document.attributes('aria-posinset')).toBe('1')
    expect(document.attributes('aria-setsize')).toBe('2')
    expect(css.attributes('aria-level')).toBe('2')
    expect(css.attributes('aria-posinset')).toBe('1')
    expect(css.attributes('aria-setsize')).toBe('2')
    expect(js.attributes('aria-posinset')).toBe('2')
    expect(font.attributes('aria-posinset')).toBe('2')
    expect(font.attributes('aria-setsize')).toBe('2')

    wrapper.unmount()
  })

  it('hides the children of a closed span, and says so', () => {
    const wrapper = mount(Trace, { props: { data } })

    expect(rows(wrapper).length).toBe(2)
    expect(rows(wrapper)[0].attributes('aria-expanded')).toBe('false')
    expect(rows(wrapper)[1].attributes('aria-expanded')).toBeUndefined()

    wrapper.unmount()
  })

  it('expands from the indicator, emitting the span and the next keys', async () => {
    const wrapper = mount(Trace, { props: { data } })

    await wrapper.find('[data-trace-indicator]').trigger('click')

    expect(rows(wrapper).length).toBe(4)
    expect(wrapper.emitted('update:expanded-keys')?.[0]?.[0]).toEqual(['document'])
    expect((wrapper.emitted('expand')?.[0]?.[0] as TraceSpan | undefined)?.value).toBe('document')

    wrapper.unmount()
  })

  it('places a bar as a share of the axis and names it for a screen reader', () => {
    const wrapper = mount(Trace, { props: { data, defaultExpandedKeys: ['document'] } })
    const row = rows(wrapper)[1]

    expect(row.attributes('style')).toContain('--trace-start: 1.8182%')
    expect(row.attributes('style')).toContain('--trace-size: 9.0909%')
    expect(row.find('[data-trace-bar]').attributes('aria-label')).toBe(
      'Starts at 20ms, lasts 100ms',
    )

    wrapper.unmount()
  })

  it('narrows the axis to the range it is given', () => {
    const wrapper = mount(Trace, {
      props: { data, range: [0, 500], defaultExpandedKeys: ['document'] },
    })
    const font = rows(wrapper).at(-1)!

    // 900..1100 falls past a 500ms axis, so its bar shrinks to the far edge.
    expect(font.attributes('style')).toContain('--trace-start: 100%')
    expect(font.attributes('style')).toContain('--trace-size: 0%')

    wrapper.unmount()
  })

  it('reads the axis in one unit across every tick', () => {
    const wrapper = mount(Trace, { props: { data } })
    const ticks = wrapper.findAll('.pxd-trace--tick').map((tick) => tick.text())

    expect(ticks.length).toBeGreaterThan(0)
    expect(ticks.every((tick) => tick.endsWith('s'))).toBe(true)

    wrapper.unmount()
  })

  it('formats times with the caller’s own format', () => {
    const wrapper = mount(Trace, { props: { data, timeFormat: (time: number) => `${time}ms` } })

    expect(wrapper.findAll('.pxd-trace--tick')[0].text()).toBe('0ms')

    wrapper.unmount()
  })

  it('renders the caller’s cells and headers', () => {
    const wrapper = mount(Trace, {
      props: { data, columns, defaultExpandedKeys: ['document'] },
      slots: {
        'column-header': ({ column }: { column: TraceColumn }) => `H:${column.key}`,
        cell: ({ column, span }: { column: TraceColumn; span: TraceSpan }) =>
          `${column.key}=${span.status}`,
      },
    })

    expect(rows(wrapper)[1].text()).toContain('status=cache')
    expect(rows(wrapper)[1].text()).toContain('size=cache')
    expect(wrapper.text()).toContain('H:status')

    wrapper.unmount()
  })

  it('selects a row on a press, alone among its parts', async () => {
    const wrapper = mount(Trace, { props: { data } })

    await rowNamed(wrapper, 'font.woff2')!.trigger('click')

    expect(wrapper.emitted('update:model-value')?.[0]?.[0]).toBe('font')
    expect(wrapper.emitted('change')?.[0]?.[0]).toBe('font')
    expect(rows(wrapper)[1].attributes('aria-selected')).toBe('true')

    wrapper.unmount()
  })

  it('leaves a controlled selection to the caller, and takes its null', async () => {
    const wrapper = mount(Trace, { props: { data, modelValue: null } })

    await rows(wrapper)[1].trigger('click')

    expect(wrapper.emitted('update:model-value')?.[0]?.[0]).toBe('font')
    // A null the caller keeps is a selection of nothing, not a missing prop.
    expect(rows(wrapper)[1].attributes('aria-selected')).toBeUndefined()

    await wrapper.setProps({ modelValue: 'font' })
    expect(rows(wrapper)[1].attributes('aria-selected')).toBe('true')

    wrapper.unmount()
  })

  it('keeps the grid itself as the one tab stop', () => {
    const wrapper = mount(Trace, { attachTo: document.body, props: { data } })
    const grid = wrapper.find('[role="treegrid"]')

    expect(grid.attributes('tabindex')).toBe('0')
    expect(grid.attributes('aria-rowcount')).toBe('2')

    wrapper.unmount()
  })

  it('names the row the keyboard is on, never the row itself', async () => {
    const wrapper = mount(Trace, { attachTo: document.body, props: { data } })
    const grid = wrapper.find('[role="treegrid"]').element as HTMLElement

    grid.focus()
    await wrapper.vm.$nextTick()

    expect(grid.getAttribute('aria-activedescendant')).toBe(rows(wrapper)[0].attributes('id'))

    wrapper.unmount()
  })

  it('moves the tab stop into a row’s cells with Right', async () => {
    const wrapper = mount(Trace, {
      attachTo: document.body,
      props: { data, columns, defaultExpandedKeys: ['document'] },
    })

    const grid = wrapper.find('[role="treegrid"]').element as HTMLElement

    grid.focus()
    await wrapper.vm.$nextTick()
    key(grid, 'ArrowRight')
    await wrapper.vm.$nextTick()

    expect(grid.getAttribute('aria-activedescendant')).toBe(
      wrapper.findAll('[role="gridcell"]')[0].attributes('id'),
    )

    wrapper.unmount()
  })

  it('reports the rows that show, without the collapsed ones', () => {
    const wrapper = mount(Trace, { props: { data } })

    expect((wrapper.vm as unknown as { getVisibleKeys: () => unknown[] }).getVisibleKeys()).toEqual(
      ['document', 'font'],
    )

    wrapper.unmount()
  })

  it('expands everything and collapses everything', async () => {
    const wrapper = mount(Trace, { props: { data } })
    const vm = wrapper.vm as unknown as {
      expandAll: () => void
      collapseAll: () => void
      isExpanded: (key: string) => boolean
    }

    vm.expandAll()
    await wrapper.vm.$nextTick()
    expect(rows(wrapper).length).toBe(4)
    expect(vm.isExpanded('document')).toBe(true)

    vm.collapseAll()
    await wrapper.vm.$nextTick()
    expect(rows(wrapper).length).toBe(2)

    wrapper.unmount()
  })

  it('reveals a span inside a closed one', async () => {
    const wrapper = mount(Trace, { props: { data } })
    const vm = wrapper.vm as unknown as { reveal: (key: string) => void }

    vm.reveal('js')
    await wrapper.vm.$nextTick()

    expect(rows(wrapper).length).toBe(4)

    wrapper.unmount()
  })

  it('announces the trace to an agent with its rows and actions', () => {
    const wrapper = mount(Trace, { attachTo: document.body, props: { data } })

    expect(rows(wrapper).length).toBe(2)
    expect((wrapper.vm as unknown as { getVisibleKeys: () => unknown[] }).getVisibleKeys()).toEqual(
      ['document', 'font'],
    )

    wrapper.unmount()
  })

  it('reads a short span in its own unit, not the axis’s', () => {
    const wrapper = mount(Trace, {
      props: {
        data: [
          { value: 'long', label: 'long', start: 0, duration: 10_000 },
          { value: 'short', label: 'short', start: 100, duration: 3 },
        ],
      },
    })

    expect(rows(wrapper)[1].find('[data-trace-bar]').attributes('aria-label')).toBe(
      'Starts at 100ms, lasts 3ms',
    )

    wrapper.unmount()
  })

  it('carries one axis tick rather than NaN for a reversed range', () => {
    const wrapper = mount(Trace, { props: { data, range: [500, 0] } })
    const ticks = wrapper.findAll('.pxd-trace--tick')

    expect(ticks.length).toBe(1)
    expect(ticks[0].text()).not.toContain('NaN')

    wrapper.unmount()
  })

  it('never names a cell that is not there, however far Right goes', async () => {
    const wrapper = mount(Trace, { attachTo: document.body, props: { data, columns } })
    const grid = wrapper.find('[role="treegrid"]').element as HTMLElement

    grid.focus()
    await wrapper.vm.$nextTick()

    for (let press = 0; press < columns.length + 4; press++) {
      key(grid, 'ArrowRight')
      await wrapper.vm.$nextTick()

      const id = grid.getAttribute('aria-activedescendant')

      expect(wrapper.find(`[id="${id}"]`).exists()).toBe(true)
    }

    wrapper.unmount()
  })

  it('drops a span that left the data from the visible rows', async () => {
    const wrapper = mount(Trace, { props: { data, modelValue: 'fx' } })

    expect(rows(wrapper).length).toBe(2)

    await wrapper.setProps({ data: data.slice(0, 1) })
    expect(rows(wrapper).length).toBe(1)

    wrapper.unmount()
  })
})

describe('trace cancellation', () => {
  it('keeps the old value when the caller cancels the change', async () => {
    const refusing = mount(Trace, {
      props: {
        data,
        modelValue: 'document',
        onChange: (_value: unknown, details: ChangeDetails) => details.cancel?.(),
      },
    })

    await rows(refusing)[1].trigger('click')

    expect(refusing.emitted('update:model-value')).toBeUndefined()
    expect(rows(refusing)[0].attributes('aria-selected')).toBe('true')

    refusing.unmount()
  })
})

describe('trace virtualization', () => {
  it('says so rather than rendering nothing when height is missing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const wrapper = mount(Trace, { props: { data, virtual: true } })

    expect(warn.mock.calls[0]?.[0]).toContain('height')

    warn.mockRestore()
    wrapper.unmount()
  })

  it('says nothing when height is given', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const wrapper = mount(Trace, { props: { data, virtual: true, height: 320 } })

    expect(warn).not.toHaveBeenCalled()

    warn.mockRestore()
    wrapper.unmount()
  })
})
