import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import Alert from '../../src/components/alert/index.vue'

describe('alert', () => {
  it('should render properly', () => {
    const wrapper = mount(Alert, {
      slots: {
        default: 'test',
      },
    })

    expect(wrapper.text()).toBe('test')

    wrapper.unmount()
  })

  it('should render label', () => {
    const wrapper = mount(Alert, {
      slots: {
        label: 'label',
      },
    })

    expect(wrapper.text()).toBe('label')

    wrapper.unmount()
  })

  it('should hide the label area when showLabel is false', () => {
    const wrapper = mount(Alert, {
      props: {
        showLabel: false,
      },
    })

    expect(wrapper.find('svg').exists()).toBe(false)

    wrapper.unmount()
  })

  it('should render action', () => {
    const wrapper = mount(Alert, {
      slots: {
        action: 'action',
      },
    })

    expect(wrapper.text()).toBe('action')

    wrapper.unmount()
  })
})
