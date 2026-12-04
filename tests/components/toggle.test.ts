import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import Toggle from '../../src/components/toggle/index.vue'

describe('toggle', () => {
  it('renders properly with default values', () => {
    const wrapper = mount(Toggle, {
      props: {
        modelValue: false,
      },
    })
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(true)
    expect((wrapper.find('input[type="checkbox"]').element as HTMLInputElement).checked).toBe(false)

    wrapper.unmount()
  })

  it('toggles state when clicked', async () => {
    const wrapper = mount(Toggle, {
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
    const wrapper = mount(Toggle, {
      props: {
        modelValue: false,
        readonly: true,
      },
    })

    const input = wrapper.find('input[type="checkbox"]')

    expect(input.attributes('aria-readonly')).toBe('true')
    expect(wrapper.find('[data-toggle]').attributes('data-readonly')).toBe('true')

    await input.setValue(true)

    expect(wrapper.emitted()).not.toHaveProperty('update:model-value')
    expect((input.element as HTMLInputElement).checked).toBe(false)

    wrapper.unmount()
  })

  it('displays custom active and inactive values correctly', async () => {
    const wrapper = mount(Toggle, {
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
    const wrapper = mount(Toggle, {
      props: {
        modelValue: false,
        activeLabel: 'on',
        inactiveLabel: 'off',
      },
    })

    const labels = wrapper.findAll('.pxd-toggle--label')
    expect(labels.length).toBe(2)
    expect(labels[0].text()).toBe('off')
    expect(labels[1].text()).toBe('on')

    wrapper.unmount()
  })
})
