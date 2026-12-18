import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import Switch from '../../src/components/switch/index.vue'

describe('switch', () => {
  it('renders properly with default values', () => {
    const wrapper = mount(Switch, {
      props: {
        modelValue: false,
      },
    })
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(true)
    expect((wrapper.find('input[type="checkbox"]').element as HTMLInputElement).checked).toBe(false)

    wrapper.unmount()
  })

  it('switchs state when clicked', async () => {
    const wrapper = mount(Switch, {
      props: {
        modelValue: false,
      },
    })

    await wrapper.find('input[type="checkbox"]').setValue(true)

    expect(wrapper.emitted()).toHaveProperty('update:model-value')
    expect(wrapper.emitted()['update:model-value'][0]).toEqual([true])

    wrapper.unmount()
  })

  it('should ignore user changes when readonly', async () => {
    const wrapper = mount(Switch, {
      props: {
        modelValue: false,
        readonly: true,
      },
    })

    const input = wrapper.find('input[type="checkbox"]')

    expect(input.attributes('aria-readonly')).toBe('true')
    expect(wrapper.find('[data-switch]').attributes('data-readonly')).toBe('true')

    await input.setValue(true)

    expect(wrapper.emitted()).not.toHaveProperty('update:model-value')
    expect((input.element as HTMLInputElement).checked).toBe(false)

    wrapper.unmount()
  })

  it('displays custom active and inactive values correctly', async () => {
    const wrapper = mount(Switch, {
      props: {
        modelValue: 'inactive',
        activeValue: 'active',
        inactiveValue: 'inactive',
      },
    })

    await wrapper.find('input[type="checkbox"]').setValue(true)

    expect(wrapper.emitted()['update:model-value'][0]).toEqual(['active'])

    wrapper.unmount()
  })

  it('renders labels properly', () => {
    const wrapper = mount(Switch, {
      props: {
        modelValue: false,
        activeLabel: 'on',
        inactiveLabel: 'off',
      },
    })

    const labels = wrapper.findAll('.pxd-switch--label')
    expect(labels.length).toBe(2)
    expect(labels[0].text()).toBe('off')
    expect(labels[1].text()).toBe('on')

    wrapper.unmount()
  })

  it('should guard changes with beforeChange and pass next and current values', async () => {
    let allowed = false
    const beforeChange = vi.fn((next: unknown, current: unknown) => {
      expect(current).toBe(false)
      return next === true && allowed
    })
    const wrapper = mount(Switch, {
      props: { modelValue: false, beforeChange },
    })
    const input = wrapper.find('input[type="checkbox"]')

    await input.setValue(true)

    expect(beforeChange).toHaveBeenLastCalledWith(true, false)
    expect(wrapper.emitted('update:model-value')).toBeUndefined()
    expect((input.element as HTMLInputElement).checked).toBe(false)

    allowed = true
    await input.setValue(true)

    expect(wrapper.emitted('update:model-value')).toEqual([[true]])

    wrapper.unmount()
  })

  it('should continue when beforeChange returns nothing', async () => {
    const wrapper = mount(Switch, {
      props: { modelValue: false, beforeChange: () => {} },
    })

    await wrapper.find('input[type="checkbox"]').setValue(true)

    expect(wrapper.emitted('update:model-value')).toEqual([[true]])

    wrapper.unmount()
  })

  it('should cancel when beforeChange rejects', async () => {
    const wrapper = mount(Switch, {
      props: { modelValue: false, beforeChange: () => Promise.reject(new Error('blocked')) },
    })
    const input = wrapper.find('input[type="checkbox"]')

    await input.setValue(true)
    await flushPromises()

    expect(wrapper.emitted('update:model-value')).toBeUndefined()
    expect((input.element as HTMLInputElement).checked).toBe(false)

    wrapper.unmount()
  })
})
