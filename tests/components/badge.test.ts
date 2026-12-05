import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import Badge from '../../src/components/badge/index.vue'

describe('badge', () => {
  it('renders properly', () => {
    const wrapper = mount(Badge)

    expect(wrapper.exists()).toBe(true)

    wrapper.unmount()
  })

  it('should render default slot', () => {
    const wrapper = mount(Badge, {
      slots: {
        default: '<span>Icon</span>',
      },
    })

    expect(wrapper.text()).toContain('Icon')

    wrapper.unmount()
  })

  it('should render label when provided', () => {
    const wrapper = mount(Badge, {
      props: {
        label: 5,
      },
    })

    expect(wrapper.find('[data-label="5"]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('should accept variant prop', () => {
    const wrapper = mount(Badge, {
      props: {
        variant: 'error',
      },
    })

    expect(wrapper.props('variant')).toBe('error')

    wrapper.unmount()
  })
})
