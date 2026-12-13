import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick } from 'vue'

// Render cost, not markup: the real cell is replaced so each of its renders can be counted.
let renders = 0

vi.mock('../../src/components/_internal/calendar-day.vue', () => ({
  default: defineComponent({
    name: 'PCalendarDay',
    inheritAttrs: false,
    props: {
      day: { type: Object, required: true },
      selected: Boolean,
      compact: Boolean,
      inRange: Boolean,
      rangeInvalid: Boolean,
    },
    emits: ['change', 'preview'],
    setup(props, { emit }) {
      return () => {
        renders++

        return h('div', {
          'data-day': props.day.key,
          onClick: () => emit('change', props.day, { reason: 'item-press' }),
          onMouseenter: () => emit('preview', props.day),
        })
      }
    },
  }),
}))

const Calendar = (await import('../../src/components/calendar/index.vue')).default

describe('calendar render cost', () => {
  it('a range press and hover repaint only the days they change', async () => {
    const wrapper = mount(Calendar, {
      props: { mode: 'range', defaultValue: new Date(2024, 7, 15) },
    })

    await nextTick()
    renders = 0

    await wrapper.find('[data-day="2024-08-20"]').trigger('click')
    await wrapper.find('[data-day="2024-08-25"]').trigger('mouseenter')
    await nextTick()

    // The pressed day plus the four that join the previewed range. A cell that carries the
    // caller's slot as `#default` on a `<template>` compiles with `createSlots`, so every cell
    // holds `DYNAMIC_SLOTS` and the whole grid re-renders instead: 84 here.
    expect(renders).toBeLessThanOrEqual(8)

    wrapper.unmount()
  })
})
