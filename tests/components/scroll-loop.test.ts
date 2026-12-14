import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import { nextTick } from 'vue'
import ScrollLoop from '../../src/components/scroll-loop/index.vue'
import { installResizeObserverMock } from '../helpers/setup'

function stubSize(el: Element, size: number) {
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: size })
  Object.defineProperty(el, 'scrollHeight', { configurable: true, value: size })
}

function stubViewport(el: Element, size: number) {
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: size })
  Object.defineProperty(el, 'clientHeight', { configurable: true, value: size })
}

async function fireSize(
  resize: ReturnType<typeof installResizeObserverMock>,
  wrapper: ReturnType<typeof mount>,
  options: { viewport: number; size: number },
) {
  stubViewport(wrapper.element, options.viewport)
  stubSize(wrapper.find('.pxd-scroll-loop--content').element, options.size)
  resize.fireAll()
  await nextTick()
  await nextTick()
}

describe('scroll-loop', () => {
  it('renders properly', () => {
    const wrapper = mount(ScrollLoop, {
      props: { data: ['Build', 'Ship'] },
    })

    expect(wrapper.exists()).toBe(true)
    expect(wrapper.attributes('data-scroll-loop')).toBeDefined()
    expect(wrapper.text()).toContain('Build')

    wrapper.unmount()
  })

  it('renders each item from data', () => {
    const wrapper = mount(ScrollLoop, {
      props: { data: ['Create', 'Explore', 'Build', 'Ship'] },
    })

    const items = wrapper.findAll('.pxd-scroll-loop--item')

    expect(items.map((item) => item.text())).toEqual(['Create', 'Explore', 'Build', 'Ship'])

    wrapper.unmount()
  })

  it('renders object items through their label', () => {
    const wrapper = mount(ScrollLoop, {
      props: { data: [{ label: 'Build' }, { label: 'Ship' }] },
    })

    expect(wrapper.findAll('.pxd-scroll-loop--item').map((item) => item.text())).toEqual([
      'Build',
      'Ship',
    ])

    wrapper.unmount()
  })

  it('lets the item slot override the rendered content', () => {
    const wrapper = mount(ScrollLoop, {
      props: { data: ['Build'] },
      slots: {
        item: '<template #item="{ item, index }"><b>{{ index }}:{{ item }}</b></template>',
      },
    })

    expect(wrapper.find('.pxd-scroll-loop--item b').text()).toBe('0:Build')

    wrapper.unmount()
  })

  it('defaults to vertical direction, forward, 40px/s', () => {
    const wrapper = mount(ScrollLoop)

    expect(wrapper.attributes('data-direction')).toBe('vertical')
    expect(wrapper.attributes('data-reverse')).toBe('false')
    expect(wrapper.attributes('data-pause-on-hover')).toBe('false')

    wrapper.unmount()
  })

  it('copies enough groups to cover the viewport and writes size and duration', async () => {
    const resize = installResizeObserverMock()
    const wrapper = mount(ScrollLoop, {
      props: { data: ['Build', 'Ship'], speed: 50 },
    })

    await fireSize(resize, wrapper, { viewport: 300, size: 100 })

    expect(wrapper.findAll('.pxd-scroll-loop--content')).toHaveLength(4)
    expect(wrapper.attributes('style')).toContain('--scroll-loop-size: 100px')
    expect(wrapper.attributes('style')).toContain('--scroll-loop-duration: 2s')

    wrapper.unmount()
  })

  it('marks all but the first group as decorative', async () => {
    const resize = installResizeObserverMock()
    const wrapper = mount(ScrollLoop, {
      props: { data: ['Build'] },
    })

    await fireSize(resize, wrapper, { viewport: 300, size: 100 })

    const contents = wrapper.findAll('.pxd-scroll-loop--content')

    expect(contents.length).toBeGreaterThan(1)
    expect(contents[0].attributes('aria-hidden')).toBeUndefined()
    expect(contents.slice(1).every((c) => c.attributes('aria-hidden') === 'true')).toBe(true)
    expect(contents.every((c) => c.attributes('inert') === undefined)).toBe(true)

    wrapper.unmount()
  })

  it('uses the viewport width and content width for horizontal direction', async () => {
    const resize = installResizeObserverMock()
    const wrapper = mount(ScrollLoop, {
      props: { direction: 'horizontal', data: ['Build'], speed: 100 },
    })

    await fireSize(resize, wrapper, { viewport: 250, size: 250 })

    expect(wrapper.attributes('data-direction')).toBe('horizontal')
    expect(wrapper.attributes('style')).toContain('--scroll-loop-size: 250px')
    expect(wrapper.attributes('style')).toContain('--scroll-loop-duration: 2.5s')

    wrapper.unmount()
  })

  it('falls back to the default speed for non-positive input', async () => {
    const resize = installResizeObserverMock()
    const wrapper = mount(ScrollLoop, {
      props: { data: ['Build'], speed: 0 },
    })

    await fireSize(resize, wrapper, { viewport: 100, size: 400 })

    expect(wrapper.attributes('style')).toContain('--scroll-loop-duration: 10s')

    wrapper.unmount()
  })

  it('marks reverse and pause on hover on the root', () => {
    const wrapper = mount(ScrollLoop, {
      props: { reverse: true, pauseOnHover: true },
    })

    expect(wrapper.attributes('data-reverse')).toBe('true')
    expect(wrapper.attributes('data-pause-on-hover')).toBe('true')

    wrapper.unmount()
  })

  it('renders as a custom element and passes attrs', () => {
    const wrapper = mount(ScrollLoop, {
      props: { as: 'ul' },
      attrs: { 'aria-label': 'Build steps' },
    })

    expect(wrapper.element.tagName).toBe('UL')
    expect(wrapper.attributes('aria-label')).toBe('Build steps')

    wrapper.unmount()
  })
})
