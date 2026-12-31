import type { VirtualListScrollSource } from '../../src/composables/use-virtual-list'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import BubbleGroup from '../../src/components/bubble-group/index.vue'
import { installResizeObserverMock } from '../helpers/setup'

function patchScrollMetrics(
  el: HTMLElement,
  initial: { scrollHeight: number; clientHeight: number; scrollTop: number },
) {
  const metrics = { ...initial }

  const clampTop = (value: number) =>
    Math.max(0, Math.min(value, metrics.scrollHeight - metrics.clientHeight))

  Object.defineProperties(el, {
    scrollHeight: {
      configurable: true,
      get: () => Math.round(metrics.scrollHeight),
    },
    clientHeight: {
      configurable: true,
      get: () => Math.round(metrics.clientHeight),
    },
    scrollTop: {
      configurable: true,
      get: () => metrics.scrollTop,
      set: (value: number) => {
        metrics.scrollTop = clampTop(value)
      },
    },
  })

  const scrollTo = vi.fn((options?: ScrollToOptions | number) => {
    if (typeof options === 'number') {
      metrics.scrollTop = clampTop(options)
    } else if (typeof options?.top === 'number') {
      metrics.scrollTop = clampTop(options.top)
    }

    el.dispatchEvent(new Event('scroll'))
  })
  el.scrollTo = scrollTo as unknown as HTMLElement['scrollTo']

  return { metrics, scrollTo }
}

async function flushRaf() {
  await new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve(undefined))
    } else {
      setTimeout(resolve, 16)
    }
  })
  await nextTick()
}

describe('bubble-group', () => {
  it('renders properly', () => {
    const wrapper = mount(BubbleGroup)

    expect(wrapper.find('.pxd-bubble-group').exists()).toBe(true)

    wrapper.unmount()
  })

  it('renders a vertical fader by default and honors the switch', () => {
    const wrapper = mount(BubbleGroup)

    expect(wrapper.find('[data-fader]').exists()).toBe(true)
    expect(wrapper.find('.pxd-fader--item.vertical').exists()).toBe(true)
    expect(wrapper.find('.pxd-fader--item.horizontal').exists()).toBe(false)

    wrapper.unmount()

    const disabled = mount(BubbleGroup, { props: { fader: false } })
    expect(disabled.find('[data-fader]').exists()).toBe(false)
    disabled.unmount()
  })

  it('lets the fader direction be overridden', () => {
    const wrapper = mount(BubbleGroup, { attrs: { 'fader-direction': 'both' } })

    expect(wrapper.find('.pxd-fader--item.horizontal').exists()).toBe(true)

    wrapper.unmount()
  })

  it('should render default slot', () => {
    const wrapper = mount(BubbleGroup, {
      slots: {
        default: '<div>Messages</div>',
      },
    })

    expect(wrapper.text()).toContain('Messages')

    wrapper.unmount()
  })

  it('keeps following the bottom while items stream in', async () => {
    const wrapper = mount(BubbleGroup, {
      props: { data: [{ id: 1 }, { id: 2 }], dataKey: 'id' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics, scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 200,
      clientHeight: 100,
      scrollTop: 100,
    })
    await flushRaf()

    metrics.scrollHeight = 300
    await wrapper.setProps({ data: [{ id: 1 }, { id: 2 }, { id: 3 }] })
    await nextTick()
    expect(scrollTo).toHaveBeenCalledWith({ top: 300, behavior: 'instant' })

    metrics.scrollHeight = 500
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()

    await wrapper.setProps({ data: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }] })
    await nextTick()
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 500, behavior: 'instant' })

    wrapper.unmount()
  })

  it('follows the bottom when it mounts over loaded items', async () => {
    const wrapper = mount(BubbleGroup, {
      props: {
        data: Array.from({ length: 20 }, (_, index) => ({ id: index })),
        dataKey: 'id',
        virtual: true,
      },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 1920,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()

    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1920, behavior: 'instant' })
    expect(container.scrollTop).toBe(1120)

    wrapper.unmount()
  })

  it('exposes forceStickToBottom for data-set switches', async () => {
    const wrapper = mount(BubbleGroup, {
      props: {
        data: Array.from({ length: 20 }, (_, index) => ({ id: index })),
        dataKey: 'id',
        virtual: true,
      },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    patchScrollMetrics(container, {
      scrollHeight: 1920,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()

    expect(container.scrollTop).toBe(1120)

    container.scrollTop = 300
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()

    ;(wrapper.vm as unknown as { forceStickToBottom: () => void }).forceStickToBottom()
    expect(container.scrollTop).toBe(1120)

    wrapper.unmount()
  })

  it('points the action BackTop at the scroll container', async () => {
    const wrapper = mount(BubbleGroup, {
      props: {
        data: [{ id: 'a' }, { id: 'b' }],
        dataKey: 'id',
      },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    patchScrollMetrics(container, {
      scrollHeight: 1000,
      clientHeight: 100,
      scrollTop: 900,
    })

    await flushRaf()

    const backTop = wrapper.find('[data-back-top]').element as HTMLElement

    expect(backTop.style.display).toBe('none')

    container.scrollTop = 0
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()

    expect(backTop.style.display).not.toBe('none')

    wrapper.unmount()
  })

  it('exposes a dom scroll source when virtualization is off', async () => {
    const resize = installResizeObserverMock()
    const wrapper = mount(BubbleGroup, {
      props: {
        data: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
        dataKey: 'id',
      },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 300,
      clientHeight: 100,
      scrollTop: 200,
    })

    Object.defineProperty(container, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        top: 0,
        bottom: 0,
        height: 0,
        left: 0,
        right: 0,
        width: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
    })

    const rows = wrapper.findAll('.pxd-bubble-group--item')

    rows.forEach((row, index) => {
      Object.defineProperty(row.element, 'offsetTop', {
        configurable: true,
        value: index * 100,
      })

      Object.defineProperty(row.element, 'getBoundingClientRect', {
        configurable: true,
        value: () => ({
          top: index * 100,
          bottom: index * 100 + 50,
          height: 50,
          left: 0,
          right: 0,
          width: 0,
          x: 0,
          y: index * 100,
          toJSON: () => ({}),
        }),
      })
    })

    await flushRaf()
    resize.fireAll()
    await flushRaf()
    scrollTo.mockClear()

    const source = (wrapper.vm as unknown as { scrollSource: VirtualListScrollSource }).scrollSource

    expect(source.getScrollOffset()).toBe(200)
    expect(source.getMaxScrollOffset()).toBe(200)
    expect(source.getOffsetForIndex(1)).toBe(300)

    source.scrollToIndex(2)
    expect(scrollTo).toHaveBeenCalledWith({ top: 400, behavior: 'instant' })

    wrapper.unmount()
  })

  it('measures dom offsets lazily after a resize instead of on every scroll', async () => {
    const resize = installResizeObserverMock()
    const wrapper = mount(BubbleGroup, {
      props: {
        data: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
        dataKey: 'id',
      },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    patchScrollMetrics(container, {
      scrollHeight: 300,
      clientHeight: 100,
      scrollTop: 200,
    })

    Object.defineProperty(container, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        top: 0,
        bottom: 0,
        height: 0,
        left: 0,
        right: 0,
        width: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
    })

    await flushRaf()

    const rows = wrapper.findAll('.pxd-bubble-group--item')
    let reads = 0

    rows.forEach((row, index) => {
      Object.defineProperty(row.element, 'offsetTop', {
        configurable: true,
        get: () => {
          reads += 1
          return index * 100
        },
      })
    })

    container.dispatchEvent(new Event('scroll'))
    await flushRaf()
    expect(reads).toBe(0)

    resize.fireAll()
    await flushRaf()
    expect(reads).toBe(0)

    const source = (wrapper.vm as unknown as { scrollSource: VirtualListScrollSource }).scrollSource

    expect(source.getOffsetForIndex(1)).toBe(300)
    expect(reads).toBe(1)
    expect(source.getOffsetForIndex(2)).toBe(400)
    expect(reads).toBe(2)

    container.dispatchEvent(new Event('scroll'))
    await flushRaf()
    expect(reads).toBe(2)

    wrapper.unmount()
  })

  it('renders header and footer slots outside items without invalidating item offsets on footer resize', async () => {
    const observers: { callback: ResizeObserverCallback; targets: Set<Element> }[] = []

    vi.stubGlobal(
      'ResizeObserver',
      class {
        targets = new Set<Element>()
        callback: ResizeObserverCallback

        constructor(callback: ResizeObserverCallback) {
          this.callback = callback
          observers.push(this)
        }

        observe(el: Element) {
          this.targets.add(el)
        }

        unobserve(el: Element) {
          this.targets.delete(el)
        }

        disconnect() {
          this.targets.clear()
        }
      },
    )

    const wrapper = mount(BubbleGroup, {
      props: {
        data: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
        dataKey: 'id',
      },
      slots: {
        header: '<div class="test-header">Earlier</div>',
        footer: '<div class="test-footer">Live</div>',
      },
    })

    expect(wrapper.find('.test-header').exists()).toBe(true)
    expect(wrapper.find('.test-footer').exists()).toBe(true)
    expect(
      wrapper.find('.pxd-bubble-group--items').findAll('.pxd-bubble-group--item'),
    ).toHaveLength(3)

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    patchScrollMetrics(container, {
      scrollHeight: 300,
      clientHeight: 100,
      scrollTop: 200,
    })

    Object.defineProperty(container, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        top: 0,
        bottom: 0,
        height: 0,
        left: 0,
        right: 0,
        width: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
    })

    await flushRaf()

    const rows = wrapper.findAll('.pxd-bubble-group--items > .pxd-bubble-group--item')
    let reads = 0

    rows.forEach((row, index) => {
      Object.defineProperty(row.element, 'offsetTop', {
        configurable: true,
        get: () => {
          reads += 1
          return index * 100
        },
      })
    })

    const source = (wrapper.vm as unknown as { scrollSource: VirtualListScrollSource }).scrollSource

    expect(source.getOffsetForIndex(1)).toBe(300)
    expect(reads).toBe(1)

    // Resizing the footer / stick content outside `.pxd-bubble-group--items` keeps cached offsets.
    const stickContent = wrapper.find('.pxd-stick-to-bottom--content').element
    for (const observer of observers) {
      if (observer.targets.has(stickContent)) {
        observer.callback([{ target: stickContent } as ResizeObserverEntry], {} as ResizeObserver)
      }
    }
    await flushRaf()

    expect(source.getOffsetForIndex(1)).toBe(300)
    expect(reads).toBe(1)

    vi.unstubAllGlobals()
    wrapper.unmount()
  })

  it('exposes a toc source over the virtualizer', async () => {
    // happy-dom has no layout: every box measures as the 50px estimate, so offsets stay stable.
    const rectSpy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      bottom: 50,
      height: 50,
      left: 0,
      right: 0,
      width: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect)

    const wrapper = mount(BubbleGroup, {
      props: { data: [{ id: 1 }, { id: 2 }, { id: 3 }], dataKey: 'id', virtual: true },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 500,
      clientHeight: 100,
      scrollTop: 0,
    })
    await flushRaf()

    try {
      const scrollSource = (wrapper.vm as unknown as { scrollSource: VirtualListScrollSource })
        .scrollSource

      expect(scrollSource.getOffsetForIndex(0)).toBe(0)
      expect(scrollSource.getOffsetForIndex(2)).toBe(100)
      // Mounting follows the bottom, so the list starts at the last of the 500px
      expect(scrollSource.getScrollOffset()).toBe(400)

      scrollSource.scrollToIndex(2)
      expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 100 }))
    } finally {
      rectSpy.mockRestore()
      wrapper.unmount()
    }
  })

  it('resumes auto-follow through late growth when clicking BackTop', async () => {
    const wrapper = mount(BubbleGroup, {
      props: {
        data: [{ id: 'a' }, { id: 'b' }],
        dataKey: 'id',
      },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 1000,
      clientHeight: 200,
      scrollTop: 0,
    })
    await flushRaf()
    expect(container.scrollTop).toBe(800)

    container.scrollTop = 100
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()

    await wrapper.find('[data-back-top]').trigger('click')
    expect(container.scrollTop).toBe(800)

    // Late layout growth right after clicking BackTop must keep sticking to the bottom
    metrics.scrollHeight = 1300
    await flushRaf()
    expect(container.scrollTop).toBe(1100)

    wrapper.unmount()
  })

  it('stops following after scrollSource.scrollToIndex jumps away from bottom', async () => {
    const wrapper = mount(BubbleGroup, {
      props: {
        data: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
        dataKey: 'id',
      },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 1000,
      clientHeight: 200,
      scrollTop: 0,
    })
    await flushRaf()
    expect(container.scrollTop).toBe(800)

    const rows = wrapper.findAll('.pxd-bubble-group--item')
    rows.forEach((row, index) => {
      Object.defineProperty(row.element, 'offsetTop', {
        configurable: true,
        value: index * 100,
      })
    })
    Object.defineProperty(container, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        top: 0,
        bottom: 200,
        height: 200,
        left: 0,
        right: 0,
        width: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
    })
    Object.defineProperty(
      wrapper.find('.pxd-stick-to-bottom--content').element,
      'getBoundingClientRect',
      {
        configurable: true,
        value: () => ({
          top: -container.scrollTop,
          bottom: -container.scrollTop + metrics.scrollHeight,
          height: metrics.scrollHeight,
          left: 0,
          right: 0,
          width: 0,
          x: 0,
          y: -container.scrollTop,
          toJSON: () => ({}),
        }),
      },
    )

    const source = (wrapper.vm as unknown as { scrollSource: VirtualListScrollSource }).scrollSource
    source.scrollToIndex(0)
    expect(container.scrollTop).toBe(0)

    // Subsequent growth must not yank back to bottom
    metrics.scrollHeight = 1400
    await wrapper.setProps({ data: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }] })
    await nextTick()
    expect(container.scrollTop).toBe(0)

    wrapper.unmount()
  })
})
