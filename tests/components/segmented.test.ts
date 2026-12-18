import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { h, nextTick } from 'vue'
import SegmentedItem from '../../src/components/segmented-item/index.vue'
import Segmented from '../../src/components/segmented/index.vue'

const options = [
  { label: 'Tab 1', value: '1' },
  { label: 'Tab 2', value: '2' },
  { label: 'Tab 3', value: '3' },
]

describe('segmented', () => {
  it('renders properly', () => {
    const wrapper = mount(Segmented)

    expect(wrapper.exists()).toBe(true)

    wrapper.unmount()
  })

  it('should render options from prop', () => {
    const wrapper = mount(Segmented, {
      props: {
        options: [
          { label: 'Tab 1', value: '1' },
          { label: 'Tab 2', value: '2' },
        ],
      },
    })

    expect(wrapper.text()).toContain('Tab 1')
    expect(wrapper.text()).toContain('Tab 2')

    wrapper.unmount()
  })

  it('should accept modelValue', () => {
    const wrapper = mount(Segmented, {
      props: {
        modelValue: '1',
        options: [
          { label: 'Tab 1', value: '1' },
          { label: 'Tab 2', value: '2' },
        ],
      },
    })

    expect(wrapper.props()).toMatchObject({ modelValue: '1' })

    wrapper.unmount()
  })

  it('should render default slot', () => {
    const wrapper = mount(Segmented, {
      slots: {
        default: '<div>Custom segmented items</div>',
      },
    })

    expect(wrapper.text()).toContain('Custom segmented items')

    wrapper.unmount()
  })

  it('should accept fullWidth prop', () => {
    const wrapper = mount(Segmented, {
      props: {
        fullWidth: true,
      },
    })

    expect(wrapper.props()).toMatchObject({ fullWidth: true })

    wrapper.unmount()
  })

  it('should mark the group invalid', () => {
    const wrapper = mount(Segmented, {
      props: {
        invalid: true,
      },
    })

    expect(wrapper.find('[data-segmented]').attributes('aria-invalid')).toBe('true')

    wrapper.unmount()
  })

  it('should guard a user change with beforeChange and pass next and current values', async () => {
    const beforeChange = vi.fn((next: string | number, current: string | number) => {
      return next !== '3' && current === '1'
    })
    const wrapper = mount(Segmented, {
      props: { modelValue: '1', options, beforeChange },
    })
    const items = wrapper.findAllComponents(SegmentedItem)

    await items[1]!.find('input').setValue(true)

    expect(beforeChange).toHaveBeenLastCalledWith('2', '1')
    expect(wrapper.emitted('update:model-value')).toEqual([['2']])

    await items[2]!.find('input').setValue(true)

    expect(beforeChange).toHaveBeenLastCalledWith('3', '1')
    expect(wrapper.emitted('update:model-value')).toEqual([['2']])
    expect((items[0]!.find('input').element as HTMLInputElement).checked).toBe(true)
    expect((items[2]!.find('input').element as HTMLInputElement).checked).toBe(false)

    wrapper.unmount()
  })

  it('should continue when beforeChange returns nothing', async () => {
    const beforeChange = vi.fn(() => {})
    const wrapper = mount(Segmented, {
      props: { modelValue: '1', options, beforeChange },
    })
    const items = wrapper.findAllComponents(SegmentedItem)

    await items[1]!.find('input').setValue(true)

    expect(beforeChange).toHaveBeenCalledWith('2', '1')
    expect(wrapper.emitted('update:model-value')).toEqual([['2']])

    wrapper.unmount()
  })

  it('should cancel an async beforeChange while restoring the selected item', async () => {
    let resolveGuard!: (allowed: boolean) => void
    const beforeChange = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveGuard = resolve
        }),
    )
    const wrapper = mount(Segmented, {
      props: { modelValue: '1', options, beforeChange },
    })
    const items = wrapper.findAllComponents(SegmentedItem)

    await items[1]!.find('input').setValue(true)

    expect(beforeChange).toHaveBeenCalledWith('2', '1')
    expect((items[0]!.find('input').element as HTMLInputElement).checked).toBe(true)
    expect((items[1]!.find('input').element as HTMLInputElement).checked).toBe(false)
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    resolveGuard(false)
    await flushPromises()

    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    const pending = items[1]!.find('input').setValue(true)

    resolveGuard(true)
    await pending
    await flushPromises()

    expect(wrapper.emitted('update:model-value')).toEqual([['2']])

    wrapper.unmount()
  })

  it('should treat a rejecting beforeChange as a canceled change', async () => {
    const beforeChange = vi.fn(() => Promise.reject(new Error('blocked')))
    const wrapper = mount(Segmented, {
      props: { modelValue: '1', options, beforeChange },
    })
    const items = wrapper.findAllComponents(SegmentedItem)

    await items[1]!.find('input').setValue(true)
    await flushPromises()

    expect(wrapper.emitted('update:model-value')).toBeUndefined()
    expect((items[0]!.find('input').element as HTMLInputElement).checked).toBe(true)

    wrapper.unmount()
  })

  it('should ignore stale async guards when another item is selected', async () => {
    const resolvers: ((allowed: boolean) => void)[] = []
    const beforeChange = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolvers.push(resolve)
        }),
    )
    const wrapper = mount(Segmented, {
      props: { modelValue: '1', options, beforeChange },
    })
    const items = wrapper.findAllComponents(SegmentedItem)

    await items[1]!.find('input').setValue(true)
    await items[2]!.find('input').setValue(true)

    resolvers[0]?.(true)
    await flushPromises()

    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    resolvers[1]?.(true)
    await flushPromises()

    expect(wrapper.emitted('update:model-value')).toEqual([['3']])

    wrapper.unmount()
  })

  it('should ignore a pending guard when the model changes externally', async () => {
    let resolveGuard!: (allowed: boolean) => void
    const beforeChange = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveGuard = resolve
        }),
    )
    const wrapper = mount(Segmented, {
      props: { modelValue: '1', options, beforeChange },
    })
    const items = wrapper.findAllComponents(SegmentedItem)

    await items[1]!.find('input').setValue(true)
    await wrapper.setProps({ modelValue: '3' })

    resolveGuard(true)
    await flushPromises()

    expect(beforeChange).toHaveBeenCalledWith('2', '1')
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('should skip beforeChange for the selected value and for readonly items', async () => {
    const beforeChange = vi.fn(() => false)
    const wrapper = mount(Segmented, {
      props: { modelValue: '1', options, beforeChange },
    })
    const items = wrapper.findAllComponents(SegmentedItem)

    await items[0]!.find('.pxd-segmented-item--label').trigger('focusin')

    expect(beforeChange).not.toHaveBeenCalled()
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    await wrapper.setProps({ readonly: true })
    await items[1]!.find('input').setValue(true)
    await nextTick()

    expect(beforeChange).not.toHaveBeenCalled()
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('should guard slotted segmented items with the group beforeChange', async () => {
    const beforeChange = vi.fn(() => false)
    const wrapper = mount(Segmented, {
      props: { modelValue: '1', beforeChange },
      slots: {
        default: () => [
          h(SegmentedItem, { value: '1', label: 'One' }),
          h(SegmentedItem, { value: '2', label: 'Two' }),
        ],
      },
    })
    const items = wrapper.findAllComponents(SegmentedItem)

    await items[1]!.find('input').setValue(true)

    expect(beforeChange).toHaveBeenCalledWith('2', '1')
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })
})
