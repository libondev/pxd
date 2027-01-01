import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import StickToBottom from '../../src/components/stick-to-bottom/index.vue'
import { lastChangePayload } from '../helpers/changes'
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

describe('PStickToBottom', () => {
  it('renders slot content inside a scroll container', () => {
    const wrapper = mount(StickToBottom, {
      slots: {
        default: '<div class="item">hello</div>',
      },
    })

    expect(wrapper.find('.pxd-stick-to-bottom--wrapper').exists()).toBe(true)
    expect(wrapper.find('.pxd-stick-to-bottom--content .item').exists()).toBe(true)
  })

  it('exposes stick-to-bottom controls', () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 200,
      clientHeight: 100,
      scrollTop: 100,
    })

    const vm = wrapper.vm as unknown as {
      isAtBottom: boolean
      scrollToBottom: (behavior?: ScrollBehavior) => void
      forceStickToBottom: () => void
      stickIfNeeded: () => void
      update: () => void
    }

    expect(vm.isAtBottom).toBe(true)

    vm.scrollToBottom()
    expect(scrollTo).toHaveBeenCalled()

    container.scrollTop = 0
    container.dispatchEvent(new Event('scroll'))
    vm.update()
    expect(vm.isAtBottom).toBe(false)

    vm.forceStickToBottom()
    expect(container.scrollTop).toBe(100)
    expect(vm.isAtBottom).toBe(true)
  })

  it('emits change when at-bottom state changes', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    patchScrollMetrics(container, {
      scrollHeight: 400,
      clientHeight: 100,
      scrollTop: 0,
    })

    // Listeners attach on the flush after mount, and the mount itself lands on the bottom
    await flushRaf()
    expect(container.scrollTop).toBe(300)

    const vm = wrapper.vm as unknown as {
      isAtBottom: boolean
      update: () => void
    }

    container.scrollTop = 0
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()
    vm.update()

    expect(vm.isAtBottom).toBe(false)
    expect(wrapper.emitted('change')).toBeTruthy()
    expect(lastChangePayload(wrapper)).toEqual(false)
  })

  it('applies default props', () => {
    const wrapper = mount(StickToBottom)

    expect(wrapper.props('threshold')).toBe(16)
    expect(wrapper.props('disabled')).toBe(false)
  })

  it('survives a correction that writes the offset before the layout catches up', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 1920,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()

    expect(container.scrollTop).toBe(1120)

    const vm = wrapper.vm as unknown as { stickIfNeeded: () => void }

    // A virtualizer re-measuring shorter items writes the offset first,
    container.scrollTop = 400
    container.dispatchEvent(new Event('scroll'))

    // and the height it was compensating for only lands in the next frame
    metrics.scrollHeight = 1200
    await flushRaf()

    // The move was the layout's, so the container keeps following
    metrics.scrollHeight = 5000
    vm.stickIfNeeded()
    expect(container.scrollTop).toBe(4200)

    wrapper.unmount()
  })

  it('stops following when the interaction leaves the view off the bottom', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div class="panel">content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 200,
      clientHeight: 100,
      scrollTop: 100,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as { stickIfNeeded: () => void }
    const now = vi.spyOn(performance, 'now')

    try {
      // Expanding a panel grows the content while the interaction window is open
      now.mockReturnValue(1000)
      wrapper.find('.panel').element.dispatchEvent(new Event('pointerdown', { bubbles: true }))

      metrics.scrollHeight = 600
      vm.stickIfNeeded()
      expect(container.scrollTop).toBe(100)

      // Later growth must not yank the view back down: the interaction ended follow
      now.mockReturnValue(2000)
      metrics.scrollHeight = 800
      vm.stickIfNeeded()
      expect(container.scrollTop).toBe(100)

      // Scrolling back to the bottom resumes it
      container.scrollTop = 700
      container.dispatchEvent(new Event('scroll'))
      metrics.scrollHeight = 900
      vm.stickIfNeeded()
      expect(container.scrollTop).toBe(800)
    } finally {
      now.mockRestore()
      wrapper.unmount()
    }
  })

  it('keeps following when content grows after the programmatic scroll', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 200,
      clientHeight: 100,
      scrollTop: 100,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as {
      isAtBottom: boolean
      scrollToBottom: () => void
      stickIfNeeded: () => void
    }

    vm.scrollToBottom()
    expect(container.scrollTop).toBe(100)

    metrics.scrollHeight = 600
    container.dispatchEvent(new Event('scroll'))

    expect(vm.isAtBottom).toBe(true)

    vm.stickIfNeeded()
    expect(container.scrollTop).toBe(500)
  })

  it('stops following when the user scrolls away and resumes at the bottom', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 200,
      clientHeight: 100,
      scrollTop: 100,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as {
      isAtBottom: boolean
      stickIfNeeded: () => void
    }

    container.scrollTop = 20
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()
    expect(vm.isAtBottom).toBe(false)

    metrics.scrollHeight = 400
    vm.stickIfNeeded()
    expect(container.scrollTop).toBe(20)

    container.scrollTop = 300
    container.dispatchEvent(new Event('scroll'))
    expect(vm.isAtBottom).toBe(true)

    vm.stickIfNeeded()
    expect(container.scrollTop).toBe(300)
  })

  it('ignores sub-threshold upward adjustments while following', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 200,
      clientHeight: 100,
      scrollTop: 100,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as { isAtBottom: boolean }

    container.scrollTop = 92
    metrics.scrollHeight = 600
    container.dispatchEvent(new Event('scroll'))

    expect(vm.isAtBottom).toBe(true)
  })

  it('stops following after consecutive sub-threshold upward scrolls', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    patchScrollMetrics(container, {
      scrollHeight: 400,
      clientHeight: 100,
      scrollTop: 300,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as { isAtBottom: boolean; stickIfNeeded: () => void }

    container.scrollTop = 294
    container.dispatchEvent(new Event('scroll'))
    expect(vm.isAtBottom).toBe(true)

    container.scrollTop = 288
    container.dispatchEvent(new Event('scroll'))
    expect(vm.isAtBottom).toBe(true)

    container.scrollTop = 282
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()
    expect(vm.isAtBottom).toBe(false)

    vm.stickIfNeeded()
    expect(container.scrollTop).toBe(282)

    wrapper.unmount()
  })

  it('resets accumulated upward travel when the scroll direction reverses', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    patchScrollMetrics(container, {
      scrollHeight: 400,
      clientHeight: 100,
      scrollTop: 300,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as { isAtBottom: boolean }

    container.scrollTop = 290
    container.dispatchEvent(new Event('scroll'))
    expect(vm.isAtBottom).toBe(true)

    container.scrollTop = 295
    container.dispatchEvent(new Event('scroll'))
    expect(vm.isAtBottom).toBe(true)

    container.scrollTop = 285
    container.dispatchEvent(new Event('scroll'))
    expect(vm.isAtBottom).toBe(true)

    container.scrollTop = 278
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()
    expect(vm.isAtBottom).toBe(false)

    wrapper.unmount()
  })

  it('applies contentClass and contentStyle to the content wrapper', () => {
    const wrapper = mount(StickToBottom, {
      props: {
        contentClass: 'custom-content',
      },
      slots: { default: '<div>content</div>' },
    })

    const content = wrapper.find('.pxd-stick-to-bottom--content')
    expect(content.classes()).toContain('custom-content')
  })

  it('applies class to the wrapper and wrapperClass to the scroller', () => {
    const wrapper = mount(StickToBottom, {
      attrs: { class: 'outer-class' },
      props: { wrapperClass: 'inner-class' },
      slots: { default: '<div>content</div>' },
    })

    const root = wrapper.find('.pxd-stick-to-bottom')
    const scroller = wrapper.find('.pxd-stick-to-bottom--wrapper')

    expect(root.classes()).toContain('outer-class')
    expect(scroller.classes()).toContain('inner-class')
    expect(scroller.classes()).not.toContain('outer-class')

    wrapper.unmount()
  })

  it('renders the action outside the scroll container', () => {
    const wrapper = mount(StickToBottom, {
      slots: {
        default: '<div>content</div>',
        action: '<div class="action-area">bottom</div>',
      },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper')
    const action = wrapper.find('.pxd-stick-to-bottom--action')

    expect(container.element.contains(action.element)).toBe(false)
    expect(action.element.parentElement).toBe(wrapper.element)

    wrapper.unmount()
  })

  it('exposes containerRef for external scroll consumers', () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const vm = wrapper.vm as unknown as { containerRef?: HTMLElement }
    expect(vm.containerRef).toBe(wrapper.find('.pxd-stick-to-bottom--wrapper').element)
  })

  it('does not render a fader by default', () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    expect(wrapper.find('[data-fader]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('wires the fader to the scroll container', async () => {
    const wrapper = mount(StickToBottom, {
      attachTo: document.body,
      props: { fader: true },
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    await nextTick()

    patchScrollMetrics(container, {
      scrollHeight: 300,
      clientHeight: 100,
      scrollTop: 100,
    })
    container.dispatchEvent(new Event('scroll'))
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    })
    await nextTick()

    const vertical = wrapper.find('.pxd-fader--item.vertical')

    expect(vertical.exists()).toBe(true)
    expect(vertical.classes('top')).toBe(true)

    wrapper.unmount()
  })

  it('honors fader direction', () => {
    const wrapper = mount(StickToBottom, {
      props: { fader: true, faderDirection: 'horizontal' },
      slots: { default: '<div>content</div>' },
    })

    expect(wrapper.find('.pxd-fader--item.horizontal').exists()).toBe(true)
    expect(wrapper.find('.pxd-fader--item.vertical').exists()).toBe(false)

    wrapper.unmount()
  })

  it('renders action slot with stick-to-bottom scope', async () => {
    const wrapper = mount(StickToBottom, {
      slots: {
        default: '<div>content</div>',
        action: `
          <template #action="{ isAtBottom, forceStickToBottom, scrollToBottom }">
            <button
              class="action-btn"
              :data-at-bottom="String(isAtBottom)"
              @click="forceStickToBottom(); scrollToBottom()"
            >
              bottom
            </button>
          </template>
        `,
      },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    patchScrollMetrics(container, {
      scrollHeight: 200,
      clientHeight: 100,
      scrollTop: 100,
    })

    await nextTick()

    const action = wrapper.find('.pxd-stick-to-bottom--action .action-btn')
    expect(action.exists()).toBe(true)
    expect(action.attributes('data-at-bottom')).toBe('true')

    container.scrollTop = 0
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()

    const vm = wrapper.vm as unknown as { update: () => void }
    vm.update()
    await nextTick()

    expect(action.attributes('data-at-bottom')).toBe('false')

    await action.trigger('click')
    expect(container.scrollTop).toBe(100)
  })

  it('keeps following when the pointerdown comes from the action slot', async () => {
    const wrapper = mount(StickToBottom, {
      slots: {
        default: '<div>content</div>',
        action: '<div class="action-area">bottom</div>',
      },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 200,
      clientHeight: 100,
      scrollTop: 100,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as { stickIfNeeded: () => void }

    wrapper
      .find('.pxd-stick-to-bottom--action .action-area')
      .element.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    metrics.scrollHeight = 600

    vm.stickIfNeeded()
    expect(container.scrollTop).toBe(500)
  })

  it('keeps following when an explicit stick comes while the interaction window is open', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div class="item">content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 1920,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as {
      forceStickToBottom: () => void
      stickIfNeeded: () => void
    }
    const now = vi.spyOn(performance, 'now')

    try {
      // The click that asks for the new content, then the consumer pinning it before it lands
      now.mockReturnValue(1000)
      wrapper.find('.item').element.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      vm.forceStickToBottom()

      // The replacement grows while the quiet window would still be open
      metrics.scrollHeight = 4000
      vm.stickIfNeeded()
      expect(container.scrollTop).toBe(3200)
    } finally {
      now.mockRestore()
      wrapper.unmount()
    }
  })

  it('does not read a shrinking clamp as the user scrolling when growth lands before the judge', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div class="item">content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as {
      forceStickToBottom: () => void
      stickIfNeeded: () => void
    }
    const now = vi.spyOn(performance, 'now')

    try {
      now.mockReturnValue(1000)
      wrapper.find('.item').element.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      vm.forceStickToBottom()

      // The content shrinks under the offset and the browser clamps it to the new bottom
      metrics.scrollHeight = 900
      container.scrollTop = 100
      container.dispatchEvent(new Event('scroll'))

      // The replacement grows in the same frame, so the judge sees the bottom moved away
      metrics.scrollHeight = 1200
      vm.stickIfNeeded()

      expect(container.scrollTop).toBe(400)
    } finally {
      now.mockRestore()
      wrapper.unmount()
    }
  })

  it('keeps following when an upward wheel returns to the bottom inside the quiet window', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div class="item">content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as { isAtBottom: boolean; stickIfNeeded: () => void }
    const now = vi.spyOn(performance, 'now')

    try {
      // A wheel up is the start of a scroll, not an interaction with the content
      now.mockReturnValue(1000)
      container.dispatchEvent(new WheelEvent('wheel', { deltaY: -120 }))
      container.scrollTop = 1080
      container.dispatchEvent(new Event('scroll'))
      await flushRaf()
      expect(vm.isAtBottom).toBe(false)

      // Back at the bottom, still inside the window a wheel once opened
      container.scrollTop = 1200
      container.dispatchEvent(new Event('scroll'))
      now.mockReturnValue(1100)

      metrics.scrollHeight = 2400
      vm.stickIfNeeded()

      expect(container.scrollTop).toBe(1600)
    } finally {
      now.mockRestore()
      wrapper.unmount()
    }
  })

  it('lets a later chunk follow once the view comes back to the bottom inside the window', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div class="item">content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as { isAtBottom: boolean; stickIfNeeded: () => void }
    const now = vi.spyOn(performance, 'now')

    try {
      now.mockReturnValue(1000)
      wrapper.find('.item').element.dispatchEvent(new Event('pointerdown', { bubbles: true }))

      container.scrollTop = 400
      container.dispatchEvent(new Event('scroll'))
      await flushRaf()
      expect(vm.isAtBottom).toBe(false)

      container.scrollTop = 1200
      container.dispatchEvent(new Event('scroll'))
      now.mockReturnValue(1100)

      metrics.scrollHeight = 2400
      vm.stickIfNeeded()

      expect(container.scrollTop).toBe(1600)
    } finally {
      now.mockRestore()
      wrapper.unmount()
    }
  })

  it('does not park follow for a press on the container itself', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div class="item">content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as { stickIfNeeded: () => void }
    const now = vi.spyOn(performance, 'now')

    try {
      // The scrollbar is part of the container, so its press targets the container itself
      now.mockReturnValue(1000)
      container.dispatchEvent(new Event('pointerdown', { bubbles: true }))

      metrics.scrollHeight = 2400
      vm.stickIfNeeded()

      expect(container.scrollTop).toBe(1600)
    } finally {
      now.mockRestore()
      wrapper.unmount()
    }
  })

  it('keeps following when content grows in the frame a sub-threshold move is judged', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div class="item">content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as { isAtBottom: boolean }

    // A trackpad nudge the judge would forgive, and the chunk that lands before it decides
    container.scrollTop = 1190
    container.dispatchEvent(new Event('scroll'))
    metrics.scrollHeight = 2600
    await flushRaf()

    expect(container.scrollTop).toBe(1800)
    expect(vm.isAtBottom).toBe(true)

    wrapper.unmount()
  })

  it('does not yank back when stickIfNeeded runs before the scroll event after an upward move', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics, scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 2000,
      clientHeight: 400,
      scrollTop: 1600,
    })
    await flushRaf()
    scrollTo.mockClear()

    const vm = wrapper.vm as unknown as { isAtBottom: boolean; stickIfNeeded: () => void }

    // Another scroll listener (e.g. a virtualizer) observes the new scrollTop and triggers a
    // MutationObserver / geometry callback before useStickToBottom's own scroll listener fires.
    container.scrollTop = 1520
    vm.stickIfNeeded()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(container.scrollTop).toBe(1520)

    // The deferred scroll event then reaches handleScroll with scrollTop unchanged.
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()

    expect(vm.isAtBottom).toBe(false)

    metrics.scrollHeight = 2400
    vm.stickIfNeeded()
    expect(container.scrollTop).toBe(1520)

    wrapper.unmount()
  })

  it('lands on the true fractional bottom instead of the rounded scroll range', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics, scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 600.4,
      clientHeight: 100,
      scrollTop: 0,
    })
    await flushRaf()

    expect(container.scrollTop).toBe(metrics.scrollHeight - metrics.clientHeight)
    expect(container.scrollTop).toBeCloseTo(500.4)

    scrollTo.mockClear()
    await flushRaf()
    await flushRaf()
    await flushRaf()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(container.scrollTop).toBeCloseTo(500.4)

    wrapper.unmount()
  })

  it('sticks to the true bottom for different fractional content heights', async () => {
    const cases = [600.4, 601.3]

    for (const scrollHeight of cases) {
      const wrapper = mount(StickToBottom, {
        slots: { default: '<div>content</div>' },
      })

      const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
      const { metrics } = patchScrollMetrics(container, {
        scrollHeight,
        clientHeight: 100,
        scrollTop: 0,
      })
      await flushRaf()

      expect(container.scrollTop).toBe(metrics.scrollHeight - metrics.clientHeight)
      expect(container.scrollTop).toBeCloseTo(scrollHeight - 100)

      wrapper.unmount()
    }
  })

  it('does not rewrite the bottom when the rounded range overshoots the true bottom by nearly a pixel', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics, scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 600.5,
      clientHeight: 100.4999,
      scrollTop: 0,
    })
    await flushRaf()

    expect(container.scrollTop).toBe(metrics.scrollHeight - metrics.clientHeight)

    scrollTo.mockClear()
    await flushRaf()
    await flushRaf()
    await flushRaf()
    expect(scrollTo).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('re-sticks when content grows by a subpixel amount after landing on the fractional bottom', async () => {
    const resize = installResizeObserverMock()
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 600.4,
      clientHeight: 100,
      scrollTop: 0,
    })
    await flushRaf()
    expect(container.scrollTop).toBeCloseTo(500.4)

    metrics.scrollHeight = 600.7
    resize.fireBox('border-box')

    expect(container.scrollTop).toBeCloseTo(500.7)
    expect(metrics.scrollHeight - container.scrollTop - metrics.clientHeight).toBeCloseTo(0)

    wrapper.unmount()
    vi.unstubAllGlobals()
  })

  it('does not rewrite the bottom repeatedly or spin settle when already at the true bottom', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 600.7,
      clientHeight: 100,
      scrollTop: 0,
    })
    await flushRaf()
    expect(container.scrollTop).toBeCloseTo(500.7)
    scrollTo.mockClear()

    const vm = wrapper.vm as unknown as { isAtBottom: boolean; stickIfNeeded: () => void }
    vm.stickIfNeeded()
    await flushRaf()
    await flushRaf()
    await flushRaf()

    const callsAfterStick = scrollTo.mock.calls.length
    expect(container.scrollTop).toBeCloseTo(500.7)
    expect(vm.isAtBottom).toBe(true)
    expect(callsAfterStick).toBeLessThanOrEqual(1)

    await flushRaf()
    await flushRaf()
    await flushRaf()
    expect(scrollTo).toHaveBeenCalledTimes(callsAfterStick)

    wrapper.unmount()
  })

  it('lands on the same fractional bottom after subpixel growth and on a fresh mount', async () => {
    const grown = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })
    const grownContainer = grown.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(grownContainer, {
      scrollHeight: 600.4,
      clientHeight: 100,
      scrollTop: 0,
    })
    await flushRaf()
    metrics.scrollHeight = 600.7
    ;(grown.vm as unknown as { stickIfNeeded: () => void }).stickIfNeeded()
    const grownOffset = metrics.scrollHeight - grownContainer.scrollTop - metrics.clientHeight
    grown.unmount()

    const fresh = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })
    const freshContainer = fresh.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const freshMetrics = patchScrollMetrics(freshContainer, {
      scrollHeight: 600.7,
      clientHeight: 100,
      scrollTop: 0,
    })
    await flushRaf()
    const freshOffset = freshMetrics.metrics.scrollHeight - freshContainer.scrollTop - 100
    fresh.unmount()

    expect(grownOffset).toBeCloseTo(0)
    expect(freshOffset).toBeCloseTo(0)
    expect(grownOffset).toBeCloseTo(freshOffset)
  })

  it('does not scroll upward or re-enter settle when scrollTop sits fractionally above integer max', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 734.4,
      clientHeight: 160,
      scrollTop: 574.4,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as { stickIfNeeded: () => void }
    vm.stickIfNeeded()
    await flushRaf()
    expect(container.scrollTop).toBe(574.4)

    scrollTo.mockClear()
    await flushRaf()
    await flushRaf()
    await flushRaf()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(container.scrollTop).toBe(574.4)

    wrapper.unmount()
  })

  it('does not yank back when scrollTop drops after a stick before the scroll event fires', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics, scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 2000,
      clientHeight: 400,
      scrollTop: 1600,
    })
    await flushRaf()

    const vm = wrapper.vm as unknown as { isAtBottom: boolean; stickIfNeeded: () => void }

    metrics.scrollHeight = 2200
    vm.stickIfNeeded()
    expect(container.scrollTop).toBe(1800)
    scrollTo.mockClear()

    // Smooth keyboard scroll moves scrollTop upward before the scroll event fires
    container.scrollTop = 1700
    await flushRaf()

    expect(scrollTo).not.toHaveBeenCalled()
    expect(container.scrollTop).toBe(1700)

    container.dispatchEvent(new Event('scroll'))
    await flushRaf()
    expect(vm.isAtBottom).toBe(false)

    wrapper.unmount()
  })

  it('follows post-write height growth on the next frame without multi-frame spinning', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics, scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 1000,
      clientHeight: 400,
      scrollTop: 600,
    })
    await flushRaf()
    scrollTo.mockClear()

    const vm = wrapper.vm as unknown as { forceStickToBottom: () => void }

    // Initial stick lands on the estimate bottom, then virtual measurement / late layout grows
    // scrollHeight before the next paint without firing another observer callback.
    metrics.scrollHeight = 1400
    vm.forceStickToBottom()
    expect(container.scrollTop).toBe(1000)

    metrics.scrollHeight = 1900
    await flushRaf()
    expect(container.scrollTop).toBe(1500)

    // Once height stabilizes, settle ends cleanly with no extra scrollTo calls.
    scrollTo.mockClear()
    await flushRaf()
    await flushRaf()
    await flushRaf()
    expect(scrollTo).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('keeps following when scrollHeight and scrollTop both shift without user scroll input (content-visibility / scroll-anchoring)', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 10000,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()
    expect(container.scrollTop).toBe(9200)

    const vm = wrapper.vm as unknown as { isAtBottom: boolean; stickIfNeeded: () => void }

    // Browser scroll-anchoring + content-visibility: auto shrinks an offscreen item and grows a
    // visible one: scrollTop drops while scrollHeight also changes, with NO user scroll gesture.
    metrics.scrollHeight = 10400
    container.scrollTop = 9000
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()

    expect(vm.isAtBottom).toBe(true)
    expect(container.scrollTop).toBe(9600)

    wrapper.unmount()
  })

  it('still stops following when the user wheels up even if scrollHeight changes in the same frame', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 5000,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()
    expect(container.scrollTop).toBe(4200)

    const vm = wrapper.vm as unknown as { isAtBottom: boolean; stickIfNeeded: () => void }

    // User genuinely wheels upward while content also grows in the same frame
    container.dispatchEvent(new WheelEvent('wheel', { deltaY: -120 }))
    metrics.scrollHeight = 5200
    container.scrollTop = 4080
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()

    expect(vm.isAtBottom).toBe(false)

    metrics.scrollHeight = 5600
    vm.stickIfNeeded()
    expect(container.scrollTop).toBe(4080)

    wrapper.unmount()
  })

  it('keeps following across multi-frame deferred layout waves (e.g. async Suspense + content-visibility)', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 1500,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()
    expect(container.scrollTop).toBe(700)

    const vm = wrapper.vm as unknown as { forceStickToBottom: () => void; isAtBottom: boolean }
    vm.forceStickToBottom()

    // Simulate 10 waves of staggered async layout expansion across frames without observer triggers
    for (let wave = 1; wave <= 10; wave++) {
      metrics.scrollHeight = 1500 + wave * 800
      await flushRaf()
    }

    expect(container.scrollTop).toBe(1500 + 10 * 800 - 800)
    expect(vm.isAtBottom).toBe(true)

    wrapper.unmount()
  })

  it('does not drop follow when scrollHeight shrinks and scrollTop drops by the same amount while not at physical bottom', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 6000,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()
    expect(container.scrollTop).toBe(5200)

    const vm = wrapper.vm as unknown as { isAtBottom: boolean }

    // Scroll anchoring pulls scrollTop down by 400px while scrollHeight shrinks by 400px.
    metrics.scrollHeight = 5600
    container.scrollTop = 4800
    container.dispatchEvent(new Event('scroll'))
    await flushRaf()

    expect(vm.isAtBottom).toBe(true)
    expect(container.scrollTop).toBe(4800)

    wrapper.unmount()
  })

  it('re-sticks when settleTick sees an upward scroll-anchor drift while scrollHeight grows', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 4000,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()
    expect(container.scrollTop).toBe(3200)

    const vm = wrapper.vm as unknown as { forceStickToBottom: () => void; isAtBottom: boolean }
    vm.forceStickToBottom()

    // Before the scroll event fires, layout grows scrollHeight and anchor shifts scrollTop up
    metrics.scrollHeight = 4600
    container.scrollTop = 3100
    await flushRaf()

    expect(vm.isAtBottom).toBe(true)
    expect(container.scrollTop).toBe(3800)

    wrapper.unmount()
  })

  it('sticks when content padding grows the border box without firing a scroll', async () => {
    const resize = installResizeObserverMock()
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 200,
      clientHeight: 100,
      scrollTop: 100,
    })
    await flushRaf()

    // Padding-block-end grows: the border box and scrollHeight grow while the content box stays
    metrics.scrollHeight = 300
    resize.fireBox('border-box')

    expect(container.scrollTop).toBe(200)

    wrapper.unmount()
    vi.unstubAllGlobals()
  })

  it('keeps following and sticks after geometry returns from zero', async () => {
    const resize = installResizeObserverMock()
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics } = patchScrollMetrics(container, {
      scrollHeight: 0,
      clientHeight: 0,
      scrollTop: 0,
    })
    await flushRaf()

    resize.fireAll()

    metrics.scrollHeight = 600
    metrics.clientHeight = 100
    resize.fireBox('border-box')

    expect(container.scrollTop).toBe(500)
    expect((wrapper.vm as unknown as { isAtBottom: boolean }).isAtBottom).toBe(true)

    wrapper.unmount()
    vi.unstubAllGlobals()
  })

  it('does not trap multi-frame smooth upward scrolling at the bottom', async () => {
    const wrapper = mount(StickToBottom, {
      slots: { default: '<div>content</div>' },
    })

    const container = wrapper.find('.pxd-stick-to-bottom--wrapper').element as HTMLElement
    const { metrics, scrollTo } = patchScrollMetrics(container, {
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })
    await flushRaf()
    expect(container.scrollTop).toBe(1200)
    scrollTo.mockClear()

    const vm = wrapper.vm as unknown as { isAtBottom: boolean; stickIfNeeded: () => void }

    container.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }))
    for (const nextTop of [1194, 1186, 1176]) {
      container.scrollTop = nextTop
      container.dispatchEvent(new Event('scroll'))
      await flushRaf()
    }

    expect(scrollTo).not.toHaveBeenCalled()
    expect(container.scrollTop).toBe(1176)
    expect(vm.isAtBottom).toBe(false)

    metrics.scrollHeight = 2500
    vm.stickIfNeeded()
    expect(container.scrollTop).toBe(1176)

    wrapper.unmount()
  })
})
