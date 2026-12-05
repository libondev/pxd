import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import Empty from '../../src/components/empty/index.vue'

describe('empty', () => {
  it('renders properly', () => {
    const wrapper = mount(Empty)

    expect(wrapper.find('.pxd-empty').exists()).toBe(true)

    wrapper.unmount()
  })

  it('should render heading', () => {
    const wrapper = mount(Empty, {
      props: {
        heading: 'No data',
      },
    })

    expect(wrapper.text()).toContain('No data')

    wrapper.unmount()
  })

  it('should render description', () => {
    const wrapper = mount(Empty, {
      props: {
        heading: 'Empty',
        description: 'Nothing to show here',
      },
    })

    expect(wrapper.text()).toContain('Nothing to show here')

    wrapper.unmount()
  })

  it('should render icon slot', () => {
    const wrapper = mount(Empty, {
      slots: {
        icon: '<span>📦</span>',
      },
    })

    expect(wrapper.text()).toContain('📦')

    wrapper.unmount()
  })

  it('should render default slot', () => {
    const wrapper = mount(Empty, {
      slots: {
        default: '<button>Retry</button>',
      },
    })

    expect(wrapper.text()).toContain('Retry')

    wrapper.unmount()
  })
})
