import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import List from '../../src/components/list/index.vue'

describe('list', () => {
  it('renders properly', () => {
    const wrapper = mount(List)

    expect(wrapper.find('.pxd-list').exists()).toBe(true)

    wrapper.unmount()
  })

  it('should render options from prop', () => {
    const wrapper = mount(List, {
      attachTo: document.body,
      props: {
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
        ],
      },
    })

    expect(wrapper.text()).toContain('Item 1')
    expect(wrapper.text()).toContain('Item 2')

    wrapper.unmount()
  })

  it('should mark matching values as checked', () => {
    const wrapper = mount(List, {
      props: {
        modelValue: ['1', '3'],
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
          { label: 'Item 3', value: '3' },
        ],
      },
    })

    const items = wrapper.findAll('[data-list-item]')
    expect(items[0]?.attributes('data-checked')).toBe('true')
    expect(items[1]?.attributes('data-checked')).toBe('false')
    expect(items[2]?.attributes('data-checked')).toBe('true')

    wrapper.unmount()
  })

  it('should set aria-multiselectable when multiple', () => {
    const wrapper = mount(List, {
      props: {
        multiple: true,
      },
    })

    expect(wrapper.find('.pxd-list').attributes('aria-multiselectable')).toBe('true')

    wrapper.unmount()
  })

  it('should render errorMessage when failed', async () => {
    const wrapper = mount(List, {
      props: {
        failed: true,
        errorMessage: 'Load failed',
      },
    })

    const error = wrapper.find('.pxd-list--error')

    expect(error.text()).toContain('Load failed')

    await error.trigger('click')

    expect(wrapper.emitted('retry')).toHaveLength(1)

    wrapper.unmount()
  })

  it('should render grouped options from prop', () => {
    const wrapper = mount(List, {
      props: {
        options: [
          {
            type: 'group',
            label: 'Group 1',
            options: [
              { label: 'Item 1', value: '1' },
              { label: 'Item 2', value: '2' },
            ],
          },
        ],
      },
    })

    expect(wrapper.text()).toContain('Group 1')
    expect(wrapper.text()).toContain('Item 1')
    expect(wrapper.text()).toContain('Item 2')

    wrapper.unmount()
  })

  it('should default loop to true', () => {
    const wrapper = mount(List)

    expect(wrapper.props('loop')).toBe(true)

    wrapper.unmount()
  })

  it('should render custom item slot', () => {
    const wrapper = mount(List, {
      props: {
        options: [{ label: 'Custom item', value: '1' }],
      },
      slots: {
        item: `<template #item="{ item }">{{ item.label }}</template>`,
      },
    })

    expect(wrapper.text()).toContain('Custom item')

    wrapper.unmount()
  })

  it('should emit select event', async () => {
    const wrapper = mount(List, {
      props: {
        options: [{ label: 'Item 1', value: '1' }],
      },
    })

    const items = wrapper.findAll('[data-list-item]')
    expect(items.length).toBeGreaterThan(0)

    await items[0].trigger('click')
    expect(wrapper.emitted('change')?.[0]?.[0]).toEqual({ label: 'Item 1', value: '1' })
    expect(wrapper.emitted('update:model-value')?.[0]?.[0]).toBe('1')

    wrapper.unmount()
  })

  it('should toggle modelValue in multiple mode', async () => {
    const wrapper = mount(List, {
      props: {
        multiple: true,
        modelValue: ['1'],
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
        ],
      },
    })

    await wrapper.findAll('[data-list-item]')[1].trigger('click')
    expect(wrapper.emitted('update:model-value')?.[0]?.[0]).toEqual(['1', '2'])

    await wrapper.setProps({ modelValue: ['1', '2'] })
    await wrapper.findAll('[data-list-item]')[0].trigger('click')
    expect(wrapper.emitted('update:model-value')?.[1]?.[0]).toEqual(['2'])

    wrapper.unmount()
  })
  it('should start from defaultActiveIndex', () => {
    const wrapper = mount(List, {
      props: {
        defaultActiveIndex: 1,
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
        ],
      },
    })

    expect((wrapper.vm as any).activeIndex).toBe(1)

    wrapper.unmount()
  })

  it('should expose focus and move focus to the container', async () => {
    const wrapper = mount(List, {
      attachTo: document.body,
      props: {
        options: [{ label: 'Item 1', value: '1' }],
      },
    })

    ;(wrapper.vm as any).focus()
    await wrapper.vm.$nextTick()

    expect(document.activeElement).toBe(wrapper.element)

    wrapper.unmount()
  })

  it('should expose setActiveIndex and mark the option as active', async () => {
    const wrapper = mount(List, {
      props: {
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
        ],
      },
    })

    ;(wrapper.vm as any).setActiveIndex(1)
    await wrapper.vm.$nextTick()

    const items = wrapper.findAll('[data-list-item]')
    expect(items[0]?.attributes('data-active')).toBeUndefined()
    expect(items[1]?.attributes('data-active')).toBe('true')

    wrapper.unmount()
  })

  it('should use aria-selected for selection instead of active state', async () => {
    const wrapper = mount(List, {
      props: {
        modelValue: '1',
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
        ],
      },
    })

    const items = wrapper.findAll('[data-list-item]')
    expect(items[0]?.attributes('aria-selected')).toBe('true')
    expect(items[1]?.attributes('aria-selected')).toBe('false')

    ;(wrapper.vm as any).setActiveIndex(1)
    await wrapper.vm.$nextTick()

    expect(items[0]?.attributes('aria-selected')).toBe('true')
    expect(items[1]?.attributes('aria-selected')).toBe('false')
    expect(items[1]?.attributes('data-active')).toBe('true')

    wrapper.unmount()
  })

  it('should ignore setActiveIndex for out-of-range and disabled options', () => {
    const wrapper = mount(List, {
      props: {
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2', disabled: true },
        ],
      },
    })
    const vm = wrapper.vm as any

    vm.setActiveIndex(0)

    vm.setActiveIndex(99)
    expect(vm.activeIndex).toBe(0)

    vm.setActiveIndex(1)
    expect(vm.activeIndex).toBe(0)

    wrapper.unmount()
  })

  it('should expose setFirstAsActive and skip disabled options', () => {
    const wrapper = mount(List, {
      props: {
        options: [
          { label: 'Item 1', value: '1', disabled: true },
          { label: 'Item 2', value: '2' },
        ],
      },
    })

    ;(wrapper.vm as any).setFirstAsActive()

    expect((wrapper.vm as any).activeIndex).toBe(1)

    wrapper.unmount()
  })

  it('should dispatch first and last', () => {
    const wrapper = mount(List, {
      props: {
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
          { label: 'Item 3', value: '3' },
        ],
      },
    })
    const vm = wrapper.vm as any

    expect(vm.dispatch('last')).toBe(true)
    expect(vm.activeIndex).toBe(2)

    expect(vm.dispatch('first')).toBe(true)
    expect(vm.activeIndex).toBe(0)

    wrapper.unmount()
  })

  it('should dispatch next and previous while skipping disabled options', () => {
    const wrapper = mount(List, {
      props: {
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2', disabled: true },
          { label: 'Item 3', value: '3' },
        ],
      },
    })
    const vm = wrapper.vm as any

    vm.setActiveIndex(0)

    expect(vm.dispatch('next')).toBe(true)
    expect(vm.activeIndex).toBe(2)

    expect(vm.dispatch('previous')).toBe(true)
    expect(vm.activeIndex).toBe(0)

    wrapper.unmount()
  })

  it('should wrap around when loop is enabled', () => {
    const wrapper = mount(List, {
      props: {
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
          { label: 'Item 3', value: '3' },
        ],
      },
    })
    const vm = wrapper.vm as any

    vm.setActiveIndex(0)
    expect(vm.dispatch('previous')).toBe(true)
    expect(vm.activeIndex).toBe(2)

    wrapper.unmount()
  })

  it('should stop at the ends when loop is disabled', () => {
    const wrapper = mount(List, {
      props: {
        loop: false,
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
        ],
      },
    })
    const vm = wrapper.vm as any

    vm.setActiveIndex(1)
    expect(vm.dispatch('next')).toBe(false)
    expect(vm.activeIndex).toBe(1)

    vm.setActiveIndex(0)
    expect(vm.dispatch('previous')).toBe(false)
    expect(vm.activeIndex).toBe(0)

    wrapper.unmount()
  })

  it('should dispatch activate and select the active option', async () => {
    const wrapper = mount(List, {
      props: {
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
        ],
      },
    })
    const vm = wrapper.vm as any

    expect(vm.dispatch('activate')).toBe(false)

    vm.setActiveIndex(1)
    expect(vm.dispatch('activate')).toBe(true)

    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('change')?.[0]?.[0]).toEqual({ label: 'Item 2', value: '2' })
    expect(wrapper.emitted('update:model-value')?.[0]?.[0]).toBe('2')

    wrapper.unmount()
  })

  it('should refuse enter-child and leave-parent on the list itself', () => {
    const wrapper = mount(List, {
      props: {
        options: [{ label: 'Item 1', value: '1' }],
      },
    })
    const vm = wrapper.vm as any

    vm.setActiveIndex(0)

    expect(vm.dispatch('enter-child')).toBe(false)
    expect(vm.dispatch('leave-parent')).toBe(false)

    wrapper.unmount()
  })

  it('should refuse every command when there are no options', () => {
    const wrapper = mount(List, { props: { options: [] } })
    const vm = wrapper.vm as any
    const commands = [
      'first',
      'last',
      'next',
      'previous',
      'activate',
      'enter-child',
      'leave-parent',
    ]

    for (const command of commands) {
      expect(vm.dispatch(command)).toBe(false)
    }

    expect(vm.activeIndex).toBe(-1)

    wrapper.unmount()
  })

  it('should move the active index on pointerover', async () => {
    const wrapper = mount(List, {
      props: {
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
        ],
      },
    })

    await wrapper.findAll('[data-list-item]')[1].trigger('pointerover', { pageX: 10, pageY: 20 })

    expect((wrapper.vm as any).activeIndex).toBe(1)

    wrapper.unmount()
  })

  it('should ignore pointerover on a disabled option', async () => {
    const wrapper = mount(List, {
      props: {
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2', disabled: true },
        ],
      },
    })

    await wrapper.findAll('[data-list-item]')[0].trigger('pointerover', { pageX: 10, pageY: 20 })
    await wrapper.findAll('[data-list-item]')[1].trigger('pointerover', { pageX: 30, pageY: 40 })

    expect((wrapper.vm as any).activeIndex).toBe(0)

    wrapper.unmount()
  })

  it('should render disabled options with data-disabled', () => {
    const wrapper = mount(List, {
      props: {
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2', disabled: true },
        ],
      },
    })

    const items = wrapper.findAll('[data-list-item]')
    expect(items[0]?.attributes('data-disabled')).toBe('false')
    expect(items[1]?.attributes('data-disabled')).toBe('true')

    wrapper.unmount()
  })

  it('should ignore direct clicks on disabled options and expose aria-disabled', async () => {
    const wrapper = mount(List, {
      props: {
        options: [{ as: 'button', label: 'Item', value: '1', disabled: true }],
      },
    })

    const item = wrapper.find('[data-list-item]')
    expect(item.attributes('aria-disabled')).toBe('true')
    expect(item.element.hasAttribute('disabled')).toBe(true)

    await item.trigger('click')

    expect(wrapper.emitted('change')).toBeUndefined()
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('should size the content for the virtual layout', async () => {
    const wrapper = mount(List, {
      props: {
        virtual: true,
        itemSize: 40,
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
        ],
      },
    })

    await wrapper.vm.$nextTick()

    expect(wrapper.find('.pxd-list--content').attributes('style')).toContain('height: 80px')

    wrapper.unmount()
  })

  it('should scroll to the first selected option in the virtual layout', async () => {
    // happy-dom has no layout, so provide the metrics that bound the scroll range.
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get: () => 36000,
    })
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get: () => 160,
    })

    try {
      const wrapper = mount(List, {
        props: {
          virtual: true,
          itemSize: 36,
          modelValue: 'extension-100',
          options: Array.from({ length: 1000 }, (_, index) => ({
            label: `Extension ${index + 1}`,
            value: `extension-${index + 1}`,
          })),
        },
      })

      await flushPromises()

      expect(wrapper.find('[data-list]').element.scrollTop).toBeGreaterThan(0)

      wrapper.unmount()
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight')
      Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight')
    }
  })

  it('should scroll to the selected option when options arrive after mount', async () => {
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get: () => 36000,
    })
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get: () => 160,
    })

    try {
      const wrapper = mount(List, {
        props: {
          virtual: true,
          itemSize: 36,
          modelValue: 'extension-100',
          options: [],
        },
      })

      await flushPromises()

      await wrapper.setProps({
        options: Array.from({ length: 1000 }, (_, index) => ({
          label: `Extension ${index + 1}`,
          value: `extension-${index + 1}`,
        })),
      })
      await flushPromises()

      expect(wrapper.find('[data-list]').element.scrollTop).toBeGreaterThan(0)

      wrapper.unmount()
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight')
      Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight')
    }
  })

  it('should scroll to the first option when options arrive after mount without selection', async () => {
    const wrapper = mount(List, {
      attachTo: document.body,
      props: {
        options: [],
      },
    })

    const container = wrapper.find('[data-list]').element as HTMLElement
    container.scrollTop = 120

    await wrapper.setProps({
      options: Array.from({ length: 20 }, (_, index) => ({
        label: `Item ${index + 1}`,
        value: `item-${index + 1}`,
      })),
    })
    await flushPromises()

    expect(container.scrollTop).toBe(0)

    wrapper.unmount()
  })

  it('should scroll up to the first selected option when async data replaces a scrolled list', async () => {
    const rect = (top: number, bottom: number): DOMRect =>
      ({
        top,
        bottom,
        left: 0,
        right: 0,
        width: 0,
        height: bottom - top,
        x: 0,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect
    const originalRect = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'getBoundingClientRect',
    )

    Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
      configurable: true,
      value(this: HTMLElement) {
        if (this.hasAttribute('data-list')) {
          return rect(100, 300)
        }

        if (this.hasAttribute('data-list-item')) {
          return rect(20, 56)
        }

        return rect(0, 0)
      },
    })

    try {
      const wrapper = mount(List, {
        attachTo: document.body,
        props: {
          modelValue: 'item-1',
          options: [],
        },
      })

      const container = wrapper.find('[data-list]').element as HTMLElement
      container.scrollTop = 120

      await wrapper.setProps({
        options: Array.from({ length: 20 }, (_, index) => ({
          label: `Item ${index + 1}`,
          value: `item-${index + 1}`,
        })),
      })
      await flushPromises()

      expect(container.scrollTop).toBeLessThan(120)

      wrapper.unmount()
    } finally {
      if (originalRect) {
        Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', originalRect)
      } else {
        // happy-dom defines the method on Element.prototype, so remove the shadow we added.
        Reflect.deleteProperty(HTMLElement.prototype, 'getBoundingClientRect')
      }
    }
  })

  it('should keep the scroll position when new options describe the same rows', async () => {
    const rect = (top: number, bottom: number): DOMRect =>
      ({
        top,
        bottom,
        left: 0,
        right: 0,
        width: 0,
        height: bottom - top,
        x: 0,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect
    const originalRect = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'getBoundingClientRect',
    )

    Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
      configurable: true,
      value(this: HTMLElement) {
        if (this.hasAttribute('data-list')) {
          return rect(100, 300)
        }

        if (this.hasAttribute('data-list-item')) {
          return rect(20, 56)
        }

        return rect(0, 0)
      },
    })

    try {
      const options = Array.from({ length: 20 }, (_, index) => ({
        label: `Item ${index + 1}`,
        value: `item-${index + 1}`,
      }))
      const wrapper = mount(List, {
        attachTo: document.body,
        props: {
          modelValue: 'item-1',
          options,
        },
      })

      const container = wrapper.find('[data-list]').element as HTMLElement
      container.scrollTop = 120

      await wrapper.setProps({ options: options.map((option) => ({ ...option })) })
      await flushPromises()

      expect(container.scrollTop).toBe(120)

      wrapper.unmount()
    } finally {
      if (originalRect) {
        Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', originalRect)
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, 'getBoundingClientRect')
      }
    }
  })

  it('should not re-render item slots on pointerover', async () => {
    let slotCalls = 0
    const wrapper = mount(List, {
      props: {
        options: Array.from({ length: 50 }, (_, index) => ({
          label: `Item ${index + 1}`,
          value: `item-${index + 1}`,
        })),
      },
      slots: {
        item: () => {
          slotCalls++
          return 'Item'
        },
      },
    })

    slotCalls = 0
    await wrapper.findAll('[data-list-item]')[1]?.trigger('pointerover', {
      pageX: 10,
      pageY: 20,
    })
    await wrapper.vm.$nextTick()

    expect(slotCalls).toBe(0)
    expect(wrapper.findAll('[data-list-item]')[1]?.attributes('data-active')).toBe('true')

    wrapper.unmount()
  })

  it('should merge itemClass into every rendered item', () => {
    const wrapper = mount(List, {
      props: {
        itemClass: 'custom-item',
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
        ],
      },
    })

    const items = wrapper.findAll('[data-list-item]')
    expect(items[0]?.classes()).toContain('custom-item')
    expect(items[0]?.classes()).toContain('pxd-list-item')
    expect(items[1]?.classes()).toContain('custom-item')

    wrapper.unmount()
  })

  it('should take the empty text from the empty prop, and let the slot replace it', () => {
    const fromProp = mount(List, { props: { options: [], emptyText: 'Nothing here.' } })

    expect(fromProp.find('.pxd-list--empty').text()).toBe('Nothing here.')

    fromProp.unmount()

    const fromSlot = mount(List, {
      props: { options: [], emptyText: 'Nothing here.' },
      slots: { empty: 'From the slot.' },
    })

    expect(fromSlot.find('.pxd-list--empty').text()).toBe('From the slot.')

    fromSlot.unmount()
  })

  it('should show the loading mask and hide the empty slot when loading', async () => {
    const wrapper = mount(List, {
      props: { loading: true, options: [] },
      slots: { empty: 'No results found.' },
    })

    expect(wrapper.find('.pxd-loading-mask').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('No results found.')
    expect(wrapper.find('.pxd-list').attributes('aria-busy')).toBe('true')

    await wrapper.setProps({ loading: false })

    expect(wrapper.find('.pxd-loading-mask').exists()).toBe(false)
    expect(wrapper.text()).toContain('No results found.')

    wrapper.unmount()
  })

  it('should keep the options visible while loading', () => {
    const wrapper = mount(List, {
      props: {
        loading: true,
        options: [{ label: 'Item 1', value: '1' }],
      },
    })

    expect(wrapper.text()).toContain('Item 1')
    expect(wrapper.find('.pxd-loading-mask').exists()).toBe(true)

    wrapper.unmount()
  })

  it('should ignore selection and navigation while loading', async () => {
    const wrapper = mount(List, {
      props: {
        loading: true,
        options: [
          { label: 'Item 1', value: '1' },
          { label: 'Item 2', value: '2' },
        ],
      },
    })
    const vm = wrapper.vm as any

    vm.setActiveIndex(0)
    expect(vm.dispatch('next')).toBe(false)
    expect(vm.dispatch('activate')).toBe(false)
    expect(vm.activeIndex).toBe(0)

    await wrapper.findAll('[data-list-item]')[1].trigger('click')
    expect(wrapper.emitted('change')).toBeUndefined()
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })
})
