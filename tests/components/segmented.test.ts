import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import Segmented from '../../src/components/segmented/index.vue'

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

    expect(wrapper.props('modelValue')).toBe('1')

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

    expect(wrapper.props('fullWidth')).toBe(true)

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
})
