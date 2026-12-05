import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import Tag from '../../src/components/tag/index.vue'

describe('tag', () => {
  it('renders properly', () => {
    const wrapper = mount(Tag, {
      slots: {
        default: 'Hello PXD!',
      },
    })

    expect(wrapper.text()).toContain('Hello PXD!')
    expect(wrapper.element.tagName).toBe('SPAN')

    wrapper.unmount()
  })

  it('should render the vue variant', () => {
    const wrapper = mount(Tag, {
      props: {
        variant: 'vue',
      },
    })

    expect(wrapper.attributes('data-variant')).toBe('vue')
    expect(wrapper.classes()).toContain('pxd-tag')

    wrapper.unmount()
  })

  it('should render as a tag', () => {
    const wrapper = mount(Tag, {
      props: {
        as: 'a',
      },
    })

    expect(wrapper.element.tagName).toBe('A')

    wrapper.unmount()
  })

  it('renders a close button that cannot submit a form', () => {
    const wrapper = mount(Tag, {
      props: {
        closeable: true,
      },
    })

    expect(wrapper.find('button').attributes('type')).toBe('button')

    wrapper.unmount()
  })

  it('defaults to a non-submitting button when rendered as a button', () => {
    const wrapper = mount(Tag, {
      props: {
        as: 'button',
      },
    })

    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.attributes('type')).toBe('button')

    wrapper.unmount()
  })
})
