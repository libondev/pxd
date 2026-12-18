import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick } from 'vue'
import { flushPopover } from '../helpers/flush-popover'

// Render cost, not markup: the list is replaced so each of its renders can be counted.
let renders = 0

vi.mock('../../src/components/list/index.vue', () => ({
  default: defineComponent({
    name: 'PList',
    inheritAttrs: false,
    props: {
      modelValue: { type: null, default: undefined },
      options: { type: Array, default: () => [] },
      loading: Boolean,
      failed: Boolean,
      empty: { type: null, default: undefined },
      multiple: Boolean,
      virtual: Boolean,
      loop: Boolean,
      defaultActiveIndex: Number,
      id: String,
      itemClass: { type: null, default: undefined },
    },
    emits: ['change', 'update:model-value', 'retry'],
    setup(_, { expose }) {
      expose({
        focus: vi.fn(),
        setFirstAsActive: vi.fn(),
      })

      return () => {
        renders++

        return h('div', { 'data-list': '' })
      }
    },
  }),
}))

const Select = (await import('../../src/components/select/index.vue')).default

const OPTIONS = Array.from({ length: 20 }, (_, index) => ({
  label: `Option ${index}`,
  value: `${index}`,
}))

describe('select render cost', () => {
  it('a re-render that leaves the list props alone does not re-render the list', async () => {
    const wrapper = mount(Select, { props: { options: OPTIONS } })

    await wrapper.find('[data-select]').trigger('click')
    await flushPopover()
    await nextTick()
    renders = 0

    await wrapper.setProps({ searchPlaceholder: 'search…' })
    await nextTick()

    // The list carries no slot content of its own unless the caller passes `#item`, so it is
    // reached through the props path and skipped; a `v-if` on a `<template #item>` would tag
    // every render with `DYNAMIC_SLOTS` and rebuild the whole list instead.
    expect(renders).toBe(0)

    await wrapper.setProps({ options: OPTIONS.slice(0, 5) })
    await nextTick()

    expect(renders).toBe(1)

    wrapper.unmount()
  })
})
