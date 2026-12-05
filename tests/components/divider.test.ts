import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import Divider from '../../src/components/divider/index.vue'

describe('divider', () => {
  it('renders a vertical divider by default', () => {
    const wrapper = mount(Divider)

    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.attributes('data-divider')).toBeDefined()
    expect(wrapper.attributes('role')).toBe('divider')
    expect(wrapper.attributes('aria-orientation')).toBe('vertical')
    expect(wrapper.classes()).toContain('pxd-divider')

    wrapper.unmount()
  })

  it('should follow the direction prop', () => {
    const wrapper = mount(Divider, {
      props: {
        direction: 'horizontal',
      },
    })

    expect(wrapper.attributes('aria-orientation')).toBe('horizontal')

    wrapper.unmount()
  })

  it('should forward attributes to the root element', () => {
    const wrapper = mount(Divider, {
      attrs: {
        id: 'above-fold',
        'aria-label': 'section break',
      },
    })

    expect(wrapper.attributes('id')).toBe('above-fold')
    expect(wrapper.attributes('aria-label')).toBe('section break')

    wrapper.unmount()
  })

  it('should merge a class with its own', () => {
    const wrapper = mount(Divider, {
      attrs: {
        class: 'mx-2',
      },
    })

    expect(wrapper.classes()).toEqual(expect.arrayContaining(['pxd-divider', 'mx-2']))

    wrapper.unmount()
  })
})
