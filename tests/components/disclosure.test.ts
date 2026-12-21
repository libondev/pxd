import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { h, nextTick } from 'vue'
import Disclosure from '../../src/components/disclosure/index.vue'

describe('disclosure', () => {
  it('renders the header and content slots', () => {
    const wrapper = mount(Disclosure, {
      slots: {
        header: '<span class="head">More</span>',
        default: '<p class="body">Body</p>',
      },
    })

    expect(wrapper.find('.head').text()).toBe('More')
    expect(wrapper.find('.body').text()).toBe('Body')

    wrapper.unmount()
  })

  it('is expanded by default and starts collapsed when expand is false', () => {
    const wrapper = mount(Disclosure)

    expect((wrapper.find('details').element as HTMLDetailsElement).open).toBe(true)

    const collapsed = mount(Disclosure, {
      props: { expand: false },
    })

    expect((collapsed.find('details').element as HTMLDetailsElement).open).toBe(false)

    collapsed.unmount()
    wrapper.unmount()
  })

  it('toggles open state on summary click', async () => {
    const wrapper = mount(Disclosure)

    await wrapper.find('summary').trigger('click')
    await nextTick()

    expect((wrapper.find('details').element as HTMLDetailsElement).open).toBe(false)

    await wrapper.find('summary').trigger('click')
    await nextTick()

    expect((wrapper.find('details').element as HTMLDetailsElement).open).toBe(true)

    wrapper.unmount()
  })

  it('emits update:expand when toggled', async () => {
    const wrapper = mount(Disclosure)

    await wrapper.find('summary').trigger('click')
    await nextTick()

    expect(wrapper.emitted('update:expand')).toEqual([[false]])

    await wrapper.find('summary').trigger('click')
    await nextTick()

    expect(wrapper.emitted('update:expand')).toEqual([[false], [true]])

    wrapper.unmount()
  })

  it('applies the expand command from outside', async () => {
    const wrapper = mount(Disclosure, {
      props: { expand: false },
    })

    await wrapper.setProps({ expand: true })
    await nextTick()

    expect((wrapper.find('details').element as HTMLDetailsElement).open).toBe(true)

    wrapper.unmount()
  })

  it('exposes isOpen to the header and toggle slots', async () => {
    const wrapper = mount(Disclosure, {
      slots: {
        header: (params: { isOpen: boolean }) =>
          h('span', { class: 'header-state' }, String(params.isOpen)),
        toggle: (params: { isOpen: boolean }) =>
          h('span', { class: 'toggle-state' }, String(params.isOpen)),
      },
    })

    expect(wrapper.find('.header-state').text()).toBe('true')
    expect(wrapper.find('.toggle-state').text()).toBe('true')
    expect(wrapper.find('.pxd-disclosure--chevron').exists()).toBe(false)

    await wrapper.find('summary').trigger('click')
    await nextTick()

    expect(wrapper.find('.header-state').text()).toBe('false')
    expect(wrapper.find('.toggle-state').text()).toBe('false')

    wrapper.unmount()
  })

  it('reveals the content overflow once the open transition ends', async () => {
    const wrapper = mount(Disclosure, {
      props: { expand: false },
      slots: { default: '<p>Body</p>' },
    })
    const grid = () => wrapper.find('details > div')

    expect(grid().classes()).toContain('overflow-hidden')

    await wrapper.setProps({ expand: true })
    await nextTick()

    expect(grid().classes()).toContain('overflow-hidden')

    const event = new Event('transitionend', { bubbles: true })

    Object.defineProperty(event, 'propertyName', { value: 'grid-template-rows' })
    grid().element.dispatchEvent(event)
    await nextTick()

    expect(grid().classes()).toContain('overflow-visible')

    await wrapper.setProps({ expand: false })
    await nextTick()

    expect(grid().classes()).toContain('overflow-hidden')

    wrapper.unmount()
  })

  it('keeps the content mounted after collapse by default', async () => {
    vi.useFakeTimers()

    const wrapper = mount(Disclosure, {
      props: { expand: true },
      slots: { default: '<p class="body">Body</p>' },
    })

    await wrapper.setProps({ expand: false })
    await nextTick()
    await vi.advanceTimersByTimeAsync(4000)

    expect(wrapper.find('.body').exists()).toBe(true)

    wrapper.unmount()
    vi.useRealTimers()
  })

  it('drops the content after the hold expires when unmount is set', async () => {
    vi.useFakeTimers()

    const wrapper = mount(Disclosure, {
      props: { expand: true, unmount: true },
      slots: { default: '<p class="body">Body</p>' },
    })

    await wrapper.setProps({ expand: false })
    await nextTick()

    expect(wrapper.find('.body').exists()).toBe(true)

    await vi.advanceTimersByTimeAsync(4500)

    expect(wrapper.find('.body').exists()).toBe(false)

    wrapper.unmount()
    vi.useRealTimers()
  })
})
