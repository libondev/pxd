import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import BackTop from '../../src/components/back-top/index.vue'
import { installResizeObserverMock } from '../helpers/setup'

async function flushFrames() {
  await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

describe('back-top', () => {
  it('renders properly', () => {
    const wrapper = mount(BackTop)

    expect(wrapper.exists()).toBe(true)

    wrapper.unmount()
  })

  it('should set default visibleThreshold', () => {
    const wrapper = mount(BackTop)

    expect(wrapper.props('visibleThreshold')).toBe(30)

    wrapper.unmount()
  })

  it('should set custom visibleThreshold', () => {
    const wrapper = mount(BackTop, {
      props: {
        visibleThreshold: 100,
      },
    })

    expect(wrapper.props('visibleThreshold')).toBe(100)

    wrapper.unmount()
  })

  it('should set appendToBody default', () => {
    const wrapper = mount(BackTop)

    expect(wrapper.props('appendToBody')).toBe(true)

    wrapper.unmount()
  })

  it('should set scrollTarget default', () => {
    const wrapper = mount(BackTop)

    expect(wrapper.props('scrollTarget')).toBe('top')

    wrapper.unmount()
  })

  it('re-measures when the scroll range changes without a scroll event', async () => {
    // happy-dom delivers no resize callback, so the observed box is fired by hand
    const resize = installResizeObserverMock()
    const host = document.createElement('div')
    const content = document.createElement('div')

    // An inline overflow makes this the scroll target; happy-dom has no layout, so the metrics
    // are stubbed on it the same way the scroll-driven tests do
    host.style.overflowY = 'auto'
    host.appendChild(content)
    document.body.appendChild(host)

    const metrics = { scrollHeight: 200, clientHeight: 100, scrollTop: 100 }

    Object.defineProperties(host, {
      scrollHeight: { configurable: true, get: () => metrics.scrollHeight },
      clientHeight: { configurable: true, get: () => metrics.clientHeight },
      scrollTop: {
        configurable: true,
        get: () => metrics.scrollTop,
        set: (value: number) => {
          metrics.scrollTop = value
        },
      },
    })

    const wrapper = mount(BackTop, {
      props: { appendToBody: false, scrollTarget: 'bottom', visibleThreshold: 30 },
      attachTo: host,
    })
    await flushFrames()

    const backTop = host.querySelector('[data-back-top]') as HTMLElement

    // At the bottom: hidden, and the range has not been seen changing yet
    expect(backTop.style.display).toBe('none')

    // A panel expands above: the range grows, no scroll event and no container box change
    metrics.scrollHeight = 600
    content.setAttribute('style', 'height: 600px')
    resize.fireAll()
    await flushFrames()

    expect(backTop.style.display).not.toBe('none')

    wrapper.unmount()
    host.remove()
    vi.unstubAllGlobals()
  })

  it('observes an explicit scroll container that is not an ancestor', async () => {
    const host = document.createElement('div')
    const content = document.createElement('div')

    host.style.overflowY = 'auto'
    host.appendChild(content)
    document.body.appendChild(host)

    const metrics = { scrollHeight: 600, clientHeight: 100, scrollTop: 300 }

    Object.defineProperties(host, {
      scrollHeight: { configurable: true, get: () => metrics.scrollHeight },
      clientHeight: { configurable: true, get: () => metrics.clientHeight },
      scrollTop: {
        configurable: true,
        get: () => metrics.scrollTop,
        set: (value: number) => {
          metrics.scrollTop = value
        },
      },
    })

    const wrapper = mount(BackTop, {
      props: {
        appendToBody: false,
        scrollContainer: host,
        scrollTarget: 'bottom',
        visibleThreshold: 30,
      },
      attachTo: document.body,
    })
    await flushFrames()

    const backTop = document.querySelector('[data-back-top]') as HTMLElement

    expect(backTop.style.display).not.toBe('none')

    metrics.scrollTop = 500
    host.dispatchEvent(new Event('scroll'))
    await flushFrames()

    expect(backTop.style.display).toBe('none')

    wrapper.unmount()
    host.remove()
  })

  it('hides when the scroll range shrinks before any resize callback fires', async () => {
    installResizeObserverMock()
    const host = document.createElement('div')

    host.style.overflowY = 'auto'
    document.body.appendChild(host)

    const metrics = { scrollHeight: 600, clientHeight: 100, scrollTop: 500 }

    Object.defineProperties(host, {
      scrollHeight: { configurable: true, get: () => metrics.scrollHeight },
      clientHeight: { configurable: true, get: () => metrics.clientHeight },
      scrollTop: {
        configurable: true,
        get: () => metrics.scrollTop,
        set: (value: number) => {
          metrics.scrollTop = value
        },
      },
    })

    const wrapper = mount(BackTop, {
      props: {
        appendToBody: false,
        scrollContainer: host,
        scrollTarget: 'bottom',
        visibleThreshold: 30,
      },
      attachTo: document.body,
    })
    await flushFrames()

    const backTop = wrapper.find('[data-back-top]').element as HTMLElement

    expect(backTop.style.display).toBe('none')

    // Content padding shrinks: the browser clamps scrollTop to the new bottom and fires scroll
    metrics.scrollHeight = 500
    metrics.scrollTop = 400
    host.dispatchEvent(new Event('scroll'))
    await flushFrames()

    expect(backTop.style.display).toBe('none')

    wrapper.unmount()
    host.remove()
    vi.unstubAllGlobals()
  })

  it('clamps the bottom scroll to the true fractional bottom', async () => {
    const host = document.createElement('div')

    host.style.overflowY = 'auto'
    document.body.appendChild(host)

    const metrics = { scrollHeight: 600.4, clientHeight: 100, scrollTop: 0 }

    Object.defineProperties(host, {
      scrollHeight: { configurable: true, get: () => Math.round(metrics.scrollHeight) },
      clientHeight: { configurable: true, get: () => Math.round(metrics.clientHeight) },
      scrollTop: {
        configurable: true,
        get: () => metrics.scrollTop,
        set: (value: number) => {
          metrics.scrollTop = value
        },
      },
    })

    const scrollTo = vi.fn((options?: ScrollToOptions | number) => {
      const top = typeof options === 'number' ? options : (options?.top ?? 0)
      metrics.scrollTop = Math.max(0, Math.min(top, metrics.scrollHeight - metrics.clientHeight))
    })
    host.scrollTo = scrollTo as unknown as HTMLElement['scrollTo']

    const wrapper = mount(BackTop, {
      props: {
        appendToBody: false,
        scrollContainer: host,
        scrollTarget: 'bottom',
        scrollBehavior: 'instant',
        visibleThreshold: 30,
      },
      attachTo: document.body,
    })
    await flushFrames()

    const backTop = wrapper.find('[data-back-top]').element as HTMLElement
    expect(backTop.style.display).not.toBe('none')

    await wrapper.find('[data-back-top]').trigger('click')
    await flushFrames()

    expect(scrollTo).toHaveBeenCalledWith({ top: 600, left: 0, behavior: 'instant' })
    expect(metrics.scrollTop).toBeCloseTo(500.4)

    wrapper.unmount()
    host.remove()
  })

  it('stays hidden across a hide and restore of the session', async () => {
    const resize = installResizeObserverMock()
    const host = document.createElement('div')

    host.style.overflowY = 'auto'
    document.body.appendChild(host)

    const metrics = { scrollHeight: 600, clientHeight: 100, scrollTop: 500 }

    Object.defineProperties(host, {
      scrollHeight: { configurable: true, get: () => metrics.scrollHeight },
      clientHeight: { configurable: true, get: () => metrics.clientHeight },
      scrollTop: {
        configurable: true,
        get: () => metrics.scrollTop,
        set: (value: number) => {
          metrics.scrollTop = value
        },
      },
    })

    const wrapper = mount(BackTop, {
      props: {
        appendToBody: false,
        scrollContainer: host,
        scrollTarget: 'bottom',
        visibleThreshold: 30,
      },
      attachTo: document.body,
    })
    await flushFrames()

    const backTop = wrapper.find('[data-back-top]').element as HTMLElement

    expect(backTop.style.display).toBe('none')

    // Hidden session: browsers report zero geometry
    metrics.scrollHeight = 0
    metrics.clientHeight = 0
    metrics.scrollTop = 0
    resize.fireAll()
    await flushFrames()

    expect(backTop.style.display).toBe('none')

    // Restored session: one row of padding is gone, so scrollTop clamps to the new bottom
    metrics.scrollHeight = 570
    metrics.clientHeight = 100
    metrics.scrollTop = 470
    host.dispatchEvent(new Event('scroll'))
    resize.fireAll()
    await flushFrames()

    expect(backTop.style.display).toBe('none')

    wrapper.unmount()
    host.remove()
    vi.unstubAllGlobals()
  })
})
