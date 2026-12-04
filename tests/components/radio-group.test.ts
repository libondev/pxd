import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import RadioGroup from '../../src/components/radio-group/index.vue'

describe('radio-group', () => {
  it('renders properly', () => {
    const wrapper = mount(RadioGroup)

    expect(wrapper.find('.pxd-radio-group').exists()).toBe(true)

    wrapper.unmount()
  })

  it('should have radiogroup role', () => {
    const wrapper = mount(RadioGroup)

    expect(wrapper.attributes('role')).toBe('radiogroup')

    wrapper.unmount()
  })

  it('should render options from prop', () => {
    const wrapper = mount(RadioGroup, {
      props: {
        options: [
          { label: 'Option 1', value: '1' },
          { label: 'Option 2', value: '2' },
        ],
      },
    })

    expect(wrapper.text()).toContain('Option 1')
    expect(wrapper.text()).toContain('Option 2')

    wrapper.unmount()
  })

  it('should render default slot', () => {
    const wrapper = mount(RadioGroup, {
      slots: {
        default: '<div>Custom radios</div>',
      },
    })

    expect(wrapper.text()).toContain('Custom radios')

    wrapper.unmount()
  })

  it('should keep every radio read-only when the group is read-only', async () => {
    const wrapper = mount(RadioGroup, {
      props: {
        modelValue: '1',
        readonly: true,
        options: [
          { label: 'Option 1', value: '1' },
          { label: 'Option 2', value: '2' },
        ],
      },
    })

    expect(wrapper.find('[data-radio-group]').attributes('aria-readonly')).toBe('true')
    expect(wrapper.findAll('input')[0].attributes('aria-readonly')).toBe('true')

    await wrapper.findAll('input')[1].setValue(true)
    await wrapper.findAll('input')[1].trigger('keydown', { key: 'ArrowDown' })

    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('should mark the group invalid', () => {
    const wrapper = mount(RadioGroup, {
      props: {
        invalid: true,
      },
    })

    expect(wrapper.find('[data-radio-group]').attributes('aria-invalid')).toBe('true')

    wrapper.unmount()
  })
})
