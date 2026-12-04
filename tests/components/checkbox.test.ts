import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import Checkbox from '../../src/components/checkbox/index.vue'

describe('checkbox', () => {
  it('renders properly', () => {
    const wrapper = mount(Checkbox)

    expect(wrapper.find('input').exists()).toBe(true)
    expect(wrapper.find('input').attributes('type')).toBe('checkbox')

    wrapper.unmount()
  })

  it('should render a checked checkbox', async () => {
    const wrapper = mount(Checkbox, {
      props: {
        modelValue: true,
      },
    })

    await wrapper.vm.$nextTick()

    expect(wrapper.find('input').attributes('checked')).toBe('')

    wrapper.unmount()
  })

  it('should render a disabled checkbox', () => {
    const wrapper = mount(Checkbox, {
      props: {
        disabled: true,
      },
    })

    expect(wrapper.find('input').attributes('disabled')).toBe('')

    wrapper.unmount()
  })

  it('should ignore user changes when readonly', async () => {
    const wrapper = mount(Checkbox, {
      props: {
        modelValue: true,
        readonly: true,
      },
    })

    const input = wrapper.find('input')

    expect(input.attributes('aria-readonly')).toBe('true')
    expect(wrapper.find('[data-checkbox]').attributes('data-readonly')).toBe('true')

    await input.setValue(false)

    expect(wrapper.emitted('update:model-value')).toBeUndefined()
    expect((input.element as HTMLInputElement).checked).toBe(true)

    wrapper.unmount()
  })

  it('should custom value', () => {
    const wrapper = mount(Checkbox, {
      props: {
        value: 'custom-value',
      },
    })

    expect(wrapper.find('input').attributes('value')).toBe('custom-value')

    wrapper.unmount()
  })
})
