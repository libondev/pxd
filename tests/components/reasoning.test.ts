import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import Reasoning from '../../src/components/reasoning/index.vue'

describe('reasoning', () => {
  it('is expanded by default', () => {
    const wrapper = mount(Reasoning)

    expect((wrapper.find('details').element as HTMLDetailsElement).open).toBe(true)

    wrapper.unmount()
  })

  it('starts collapsed when expand is false', () => {
    const wrapper = mount(Reasoning, {
      props: { expand: false },
    })

    expect((wrapper.find('details').element as HTMLDetailsElement).open).toBe(false)

    wrapper.unmount()
  })

  it('renders an empty title when none is provided', () => {
    const wrapper = mount(Reasoning)

    expect(wrapper.find('.pxd-reasoning--title').text()).toBe('')

    wrapper.unmount()
  })

  it('renders the heading prop instead of the locale text', () => {
    const wrapper = mount(Reasoning, {
      props: { heading: 'Planning' },
    })

    expect(wrapper.find('.pxd-reasoning--title').text()).toBe('Planning')

    wrapper.unmount()
  })

  it('toggles on trigger click', async () => {
    const wrapper = mount(Reasoning, {
      slots: { default: '<p>Trace</p>' },
    })

    await wrapper.find('summary').trigger('click')
    await nextTick()

    expect((wrapper.find('details').element as HTMLDetailsElement).open).toBe(false)

    wrapper.unmount()
  })

  it('keeps the slot mounted while open', () => {
    const wrapper = mount(Reasoning, {
      props: { expand: true },
      slots: { default: '<p>Trace</p>' },
    })

    expect(wrapper.find('.pxd-reasoning--content').exists()).toBe(true)

    wrapper.unmount()
  })

  it('drops the slot content after the hold expires', async () => {
    vi.useFakeTimers()

    const wrapper = mount(Reasoning, {
      props: { expand: true },
      slots: { default: '<p>Trace</p>' },
    })

    await wrapper.setProps({ expand: false })
    await nextTick()

    // Still mounted while the row collapses, so a re-open inside the hold reuses the tree.
    expect(wrapper.find('.pxd-reasoning--content').exists()).toBe(true)

    // The hold is three seconds plus the transition: half of it must not drop the body yet.
    await vi.advanceTimersByTimeAsync(1500)

    expect(wrapper.find('.pxd-reasoning--content').exists()).toBe(true)

    await vi.advanceTimersByTimeAsync(3000)

    expect(wrapper.find('.pxd-reasoning--content').exists()).toBe(false)

    wrapper.unmount()
    vi.useRealTimers()
  })
})
