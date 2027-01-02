import type { TraceSpan } from '../../src/components/trace/types'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import { nextTick } from 'vue'
import Trace from '../../src/components/trace/index.vue'

const ROWS = 300
const KEYS = 20
// Render-cost tests mount hundreds of rows and drive them key by key; the 5s default only
// holds on an idle machine.
const TEST_TIMEOUT = 30_000

const spans: TraceSpan[] = Array.from({ length: ROWS }, (_, index) => ({
  value: `span-${index}`,
  label: `Span ${index}`,
  start: index,
  duration: 5,
}))

const nested: TraceSpan[] = Array.from({ length: ROWS / 4 }, (_, index) => ({
  value: `parent-${index}`,
  label: `Parent ${index}`,
  start: index,
  duration: 5,
  children: Array.from({ length: 3 }, (_, child) => ({
    value: `child-${index}-${child}`,
    label: `Child ${child}`,
    start: index,
    duration: 1,
  })),
}))

/** How many rows an arrow key writes to. Two move; the rest must stay untouched. */
function countRowWrites(wrapper: ReturnType<typeof mount>, press: () => Promise<void>) {
  const writes = new Map<Element, number>()
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      const row = (record.target as Element).closest('[data-trace-row]')

      if (row) {
        writes.set(row, (writes.get(row) ?? 0) + 1)
      }
    }
  })

  observer.observe(wrapper.element, { attributes: true, subtree: true })

  return press().then(() => {
    observer.takeRecords()
    observer.disconnect()

    return writes.size
  })
}

async function pressKeys(wrapper: ReturnType<typeof mount>, count = KEYS) {
  const grid = wrapper.find('[role="treegrid"]').element as HTMLElement

  grid.focus()
  await nextTick()

  for (let index = 0; index < count; index++) {
    grid.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    )
    await nextTick()
  }
}

describe('trace render cost', () => {
  it(
    'an arrow key rewrites two rows, not every row',
    async () => {
      const wrapper = mount(Trace, { attachTo: document.body, props: { data: spans } })

      await pressKeys(wrapper, 1)

      const written = await countRowWrites(wrapper, () => pressKeys(wrapper, 1))

      // The row that loses the mark and the row that takes it. A whole-list patch writes every
      // row, which is what a `v-for` child carrying slots of its own does.
      expect(written).toBeLessThanOrEqual(3)

      wrapper.unmount()
    },
    TEST_TIMEOUT,
  )

  it(
    'a caller’s cell slot costs the same as none',
    async () => {
      const plain = mount(Trace, { attachTo: document.body, props: { data: spans } })
      const slotted = mount(Trace, {
        attachTo: document.body,
        props: { data: spans, columns: [{ key: 'status', label: 'Status' }] },
        slots: { cell: ({ span }: { span: TraceSpan }) => String(span.value) },
      })

      await pressKeys(plain, 1)
      await pressKeys(slotted, 1)

      const without = await countRowWrites(plain, () => pressKeys(plain, 1))
      const withSlot = await countRowWrites(slotted, () => pressKeys(slotted, 1))

      // A slot handed to a `v-for` child as content compiles with `DYNAMIC_SLOTS` and re-renders
      // every row; one handed as a prop keeps its identity and the cost stays put.
      expect(withSlot).toBeLessThanOrEqual(without + 1)

      plain.unmount()
      slotted.unmount()
    },
    TEST_TIMEOUT,
  )

  it(
    'the time axis and bar labels are not recomputed for a keystroke',
    async () => {
      const wrapper = mount(Trace, { attachTo: document.body, props: { data: spans } })
      const bars = () =>
        wrapper.findAll('[data-trace-bar]').map((bar) => bar.attributes('aria-label'))

      const before = bars()

      await pressKeys(wrapper)
      expect(bars()).toEqual(before)

      wrapper.unmount()
    },
    TEST_TIMEOUT,
  )

  it(
    'opening the last span touches no other row',
    async () => {
      const wrapper = mount(Trace, { attachTo: document.body, props: { data: nested } })
      const grid = wrapper.find('[role="treegrid"]').element as HTMLElement

      grid.focus()
      await nextTick()
      grid.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
      )
      await nextTick()

      const written = await countRowWrites(wrapper, async () => {
        grid.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
        )
        await nextTick()
      })

      // Nothing sits below the last row, so opening it cannot renumber anything.
      expect(written).toBeLessThanOrEqual(2)

      wrapper.unmount()
    },
    TEST_TIMEOUT,
  )

  it(
    'opening a span in the middle leaves the rows above it alone',
    async () => {
      const wrapper = mount(Trace, { attachTo: document.body, props: { data: nested } })
      const grid = wrapper.find('[role="treegrid"]').element as HTMLElement

      grid.focus()
      await nextTick()
      // Row 20 of 75, with rows on both sides of it.
      for (let step = 0; step < 21; step++) {
        grid.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        )
        await nextTick()
      }

      const touched = new Set<string>()
      const observer = new MutationObserver((records) => {
        for (const record of records) {
          const row = (record.target as Element).closest?.('[data-trace-row]')

          if (row) {
            touched.add(row.getAttribute('data-key') ?? '')
          }
        }
      })

      observer.observe(wrapper.element, { attributes: true, subtree: true })
      grid.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      )
      await nextTick()
      await new Promise((resolve) => setTimeout(resolve, 0))
      observer.disconnect()

      const above = [...touched].filter((key) => Number(key.split('-')[1]) < 20)

      // Rows above keep their place and their place among siblings: opening a span below them
      // is no reason to patch them, and a whole-list rebuild would.
      expect(above).toEqual([])

      wrapper.unmount()
    },
    TEST_TIMEOUT,
  )
})
