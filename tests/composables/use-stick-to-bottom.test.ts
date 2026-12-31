import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick, shallowRef } from 'vue'
import { useStickToBottom } from '../../src/composables/use-stick-to-bottom'
import { installResizeObserverMock, runWithScope } from '../helpers/setup'

interface ScrollMetrics {
  scrollHeight: number
  clientHeight: number
  scrollTop: number
}

function createScrollContainer(initial: ScrollMetrics) {
  const el = document.createElement('div')
  document.body.appendChild(el)

  const metrics: ScrollMetrics = { ...initial }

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

  const scrollTo = vi.fn((arg?: ScrollToOptions | number) => {
    const requested = typeof arg === 'number' ? arg : arg?.top

    if (typeof requested === 'number') {
      metrics.scrollTop = clampTop(requested)
    }

    el.dispatchEvent(new Event('scroll'))
  })

  el.scrollTo = scrollTo as unknown as HTMLElement['scrollTo']

  return { el, metrics, scrollTo }
}

async function flushRaf() {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })
  await nextTick()
}

describe('useStickToBottom', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('allows multi-frame sub-threshold upward scrolling without snapping back to bottom', async () => {
    const { el, metrics, scrollTo } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    await flushRaf()

    expect(metrics.scrollTop).toBe(1200)
    scrollTo.mockClear()

    // Simulate a 120Hz smooth mouse wheel / trackpad moving 6px per animation frame
    metrics.scrollTop = 1194
    el.dispatchEvent(new Event('scroll'))
    await flushRaf()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(metrics.scrollTop).toBe(1194)
    expect(result.isAtBottom.value).toBe(true)

    metrics.scrollTop = 1188
    el.dispatchEvent(new Event('scroll'))
    await flushRaf()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(metrics.scrollTop).toBe(1188)
    expect(result.isAtBottom.value).toBe(true)

    metrics.scrollTop = 1182
    el.dispatchEvent(new Event('scroll'))
    await flushRaf()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(metrics.scrollTop).toBe(1182)
    expect(result.isAtBottom.value).toBe(false)

    metrics.scrollHeight = 2500
    result.stickIfNeeded()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(metrics.scrollTop).toBe(1182)

    stop()
  })

  it('yields streaming sticks during an upward wheel gesture so smooth scroll is never aborted', async () => {
    const { el, metrics, scrollTo } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    await flushRaf()
    scrollTo.mockClear()

    // User initiates wheel up; streaming grows height before compositor commits the first scroll step
    el.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }))
    metrics.scrollHeight = 2040
    result.stickIfNeeded()
    expect(scrollTo).not.toHaveBeenCalled()

    // Frame 1: smooth scroll starts with a sub-threshold 8px step while streaming continues
    metrics.scrollTop = 1192
    el.dispatchEvent(new Event('scroll'))
    metrics.scrollHeight = 2080
    result.stickIfNeeded()
    await flushRaf()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(metrics.scrollTop).toBe(1192)

    // Frame 2: smooth scroll crosses threshold and releases follow immediately
    metrics.scrollTop = 1180
    el.dispatchEvent(new Event('scroll'))
    expect(result.isAtBottom.value).toBe(false)

    metrics.scrollHeight = 2400
    result.stickIfNeeded()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(metrics.scrollTop).toBe(1180)

    stop()
  })

  it('resumes sticking after a tiny accidental wheel graze that stays within threshold', async () => {
    vi.useFakeTimers()

    const { el, metrics } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    vi.advanceTimersByTime(64)
    expect(metrics.scrollTop).toBe(1200)

    // Tiny 3px graze followed by streaming content
    el.dispatchEvent(new WheelEvent('wheel', { deltaY: -3 }))
    metrics.scrollTop = 1197
    el.dispatchEvent(new Event('scroll'))

    metrics.scrollHeight = 2400
    result.stickIfNeeded()
    expect(metrics.scrollTop).toBe(1197)

    // After the upward gesture window expires with no further scroll up, deferred stick catches up
    vi.advanceTimersByTime(350)
    expect(metrics.scrollTop).toBe(1600)
    expect(result.isAtBottom.value).toBe(true)

    stop()
  })

  it('clears upward gesture suppression immediately on a downward wheel at physical bottom', async () => {
    const { el, metrics } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    await flushRaf()

    el.dispatchEvent(new WheelEvent('wheel', { deltaY: -5 }))
    el.dispatchEvent(new WheelEvent('wheel', { deltaY: 10 }))

    metrics.scrollHeight = 2400
    result.stickIfNeeded()
    expect(metrics.scrollTop).toBe(1600)

    stop()
  })

  it('ignores upward wheel inside a nested scrollable descendant that can still scroll up', async () => {
    const { el, metrics } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const codeBlock = document.createElement('pre')
    codeBlock.style.overflowY = 'auto'
    Object.defineProperties(codeBlock, {
      scrollHeight: { configurable: true, value: 400 },
      clientHeight: { configurable: true, value: 100 },
      scrollTop: { configurable: true, writable: true, value: 50 },
    })
    el.appendChild(codeBlock)

    const { result, stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    await flushRaf()

    // Wheel inside inner scrollable code block with scrollTop > 0 should not pause outer stick
    codeBlock.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true }))
    metrics.scrollHeight = 2300
    result.stickIfNeeded()
    expect(metrics.scrollTop).toBe(1500)

    // Once inner code block hits scrollTop === 0, wheel chains upward and pauses outer stick
    codeBlock.scrollTop = 0
    codeBlock.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true }))
    metrics.scrollHeight = 2600
    result.stickIfNeeded()
    expect(metrics.scrollTop).toBe(1500)

    stop()
  })

  it('ignores pinch-zoom and defaultPrevented wheel events', async () => {
    const { el, metrics } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    await flushRaf()

    // happy-dom's WheelEvent extends UIEvent rather than MouseEvent, so set ctrlKey explicitly
    const zoomWheel = new WheelEvent('wheel', { deltaY: -100 })
    Object.defineProperty(zoomWheel, 'ctrlKey', { value: true })
    el.dispatchEvent(zoomWheel)
    metrics.scrollHeight = 2200
    result.stickIfNeeded()
    expect(metrics.scrollTop).toBe(1400)

    const prevented = new WheelEvent('wheel', { deltaY: -100, cancelable: true })
    prevented.preventDefault()
    el.dispatchEvent(prevented)
    metrics.scrollHeight = 2500
    result.stickIfNeeded()
    expect(metrics.scrollTop).toBe(1700)

    stop()
  })

  it('does not yank back when unrelated mutations call stickIfNeeded during a sub-threshold move', async () => {
    const { el, metrics, scrollTo } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    await flushRaf()
    scrollTo.mockClear()

    // User scrolls up 8px (sub-threshold), then a hover toolbar triggers stickIfNeeded without height growth
    metrics.scrollTop = 1192
    el.dispatchEvent(new Event('scroll'))
    await flushRaf()

    result.stickIfNeeded()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(metrics.scrollTop).toBe(1192)

    // Next upward step crosses threshold cleanly
    metrics.scrollTop = 1180
    el.dispatchEvent(new Event('scroll'))
    await flushRaf()
    expect(result.isAtBottom.value).toBe(false)

    stop()
  })

  it('handles touch scroll up and inertial momentum without fighting streaming', async () => {
    const { el, metrics, scrollTo } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    await flushRaf()
    scrollTo.mockClear()

    const createTouchEvent = (type: string, clientY?: number) => {
      const ev = new Event(type, { bubbles: true })
      Object.defineProperty(ev, 'touches', {
        value: clientY == null ? [] : [{ clientY }],
      })
      return ev
    }

    el.dispatchEvent(createTouchEvent('touchstart', 300))
    // Drag finger downward (clientY increases) to scroll content upward
    el.dispatchEvent(createTouchEvent('touchmove', 310))

    metrics.scrollHeight = 2100
    result.stickIfNeeded()
    expect(scrollTo).not.toHaveBeenCalled()

    metrics.scrollTop = 1190
    el.dispatchEvent(new Event('scroll'))
    el.dispatchEvent(createTouchEvent('touchend'))

    // Momentum continues after touchend even while height changes
    metrics.scrollHeight = 2200
    metrics.scrollTop = 1170
    el.dispatchEvent(new Event('scroll'))

    expect(result.isAtBottom.value).toBe(false)
    expect(metrics.scrollTop).toBe(1170)

    stop()
  })

  it('lets scrollbar drags escape even while scrollHeight changes concurrently', async () => {
    const { el, metrics, scrollTo } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    await flushRaf()
    scrollTo.mockClear()

    // Press container scrollbar, then drag upward slowly across frames while content streams
    el.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    metrics.scrollHeight = 2050
    metrics.scrollTop = 1192
    el.dispatchEvent(new Event('scroll'))
    result.stickIfNeeded()
    expect(scrollTo).not.toHaveBeenCalled()

    metrics.scrollHeight = 2100
    metrics.scrollTop = 1175
    el.dispatchEvent(new Event('scroll'))
    expect(result.isAtBottom.value).toBe(false)
    expect(metrics.scrollTop).toBe(1175)

    stop()
  })

  it('supports upward keyboard scrolling while ignoring downward keys and editable targets', async () => {
    const { el, metrics, scrollTo } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    await flushRaf()
    scrollTo.mockClear()

    // Downward key does not pause sticking
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
    metrics.scrollHeight = 2100
    result.stickIfNeeded()
    expect(metrics.scrollTop).toBe(1300)
    scrollTo.mockClear()

    // ArrowUp inside an input does not pause sticking
    const input = document.createElement('input')
    el.appendChild(input)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    metrics.scrollHeight = 2200
    result.stickIfNeeded()
    expect(metrics.scrollTop).toBe(1400)
    scrollTo.mockClear()

    // PageUp on document.body (click-focused scroller in Chromium) pauses sticking
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }))
    metrics.scrollHeight = 2300
    result.stickIfNeeded()
    expect(scrollTo).not.toHaveBeenCalled()

    metrics.scrollTop = 1000
    el.dispatchEvent(new Event('scroll'))
    expect(result.isAtBottom.value).toBe(false)

    stop()
  })

  it('supports large custom thresholds without rubber-banding partial upward scrolls', async () => {
    const { el, metrics, scrollTo } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el, undefined, { threshold: 100 }))
    await nextTick()
    await flushRaf()
    scrollTo.mockClear()

    // First wheel click moves 60px (< 100px threshold) — must stay at 1140, not snap back to 1200
    el.dispatchEvent(new WheelEvent('wheel', { deltaY: -60 }))
    metrics.scrollTop = 1140
    el.dispatchEvent(new Event('scroll'))
    await flushRaf()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(metrics.scrollTop).toBe(1140)
    expect(result.isAtBottom.value).toBe(true)

    // Second wheel click moves another 60px (total 120px > 100px) — releases follow cleanly
    el.dispatchEvent(new WheelEvent('wheel', { deltaY: -60 }))
    metrics.scrollTop = 1080
    el.dispatchEvent(new Event('scroll'))
    expect(result.isAtBottom.value).toBe(false)

    stop()
  })

  it('ignores macOS/iOS rubber-band overscroll bounce-back at the bottom', async () => {
    const { el, metrics } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    await flushRaf()
    expect(metrics.scrollTop).toBe(1200)

    // Overscroll past maxScrollTop
    metrics.scrollTop = 1245
    el.dispatchEvent(new Event('scroll'))

    // Bounce back toward bottom while content also grows slightly
    metrics.scrollHeight = 2030
    metrics.scrollTop = 1215
    el.dispatchEvent(new Event('scroll'))
    await flushRaf()

    expect(result.isAtBottom.value).toBe(true)
    expect(metrics.scrollTop).toBe(1230)

    stop()
  })

  it('does not lose follow when clientHeight grows and clamps scrollTop', async () => {
    const { el, metrics } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 600,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    await flushRaf()
    expect(metrics.scrollTop).toBe(1400)

    // Chat composer shrinks, so container clientHeight grows and clamps scrollTop from 1400 to 1300
    metrics.clientHeight = 700
    metrics.scrollTop = 1300
    el.dispatchEvent(new Event('scroll'))
    await flushRaf()

    expect(result.isAtBottom.value).toBe(true)

    metrics.scrollHeight = 2200
    result.stickIfNeeded()
    expect(metrics.scrollTop).toBe(1500)

    stop()
  })

  it('tracks isAtBottom accurately when enabled is false and toggles cleanly', async () => {
    const enabled = shallowRef(false)
    const { el, metrics, scrollTo } = createScrollContainer({
      scrollHeight: 600,
      clientHeight: 200,
      scrollTop: 0,
    })

    const { result, stop } = runWithScope(() => useStickToBottom(el, undefined, { enabled }))
    await nextTick()

    expect(scrollTo).not.toHaveBeenCalled()
    expect(result.isAtBottom.value).toBe(false)

    // Re-enabling while scrolled to top must not yank to bottom
    enabled.value = true
    await nextTick()
    metrics.scrollHeight = 800
    result.stickIfNeeded()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(metrics.scrollTop).toBe(0)

    // Returning to bottom resumes follow
    metrics.scrollTop = 600
    el.dispatchEvent(new Event('scroll'))
    expect(result.isAtBottom.value).toBe(true)

    metrics.scrollHeight = 1000
    result.stickIfNeeded()
    expect(metrics.scrollTop).toBe(800)

    stop()
  })

  it('syncs follow state in update() and cleans up listeners even if ref cleared before dispose', async () => {
    const containerRef = shallowRef<HTMLElement | null>(null)
    const { el, metrics, scrollTo } = createScrollContainer({
      scrollHeight: 1000,
      clientHeight: 400,
      scrollTop: 0,
    })
    containerRef.value = el

    const { result, stop } = runWithScope(() => useStickToBottom(containerRef))
    await nextTick()
    await flushRaf()
    expect(metrics.scrollTop).toBe(600)
    scrollTo.mockClear()

    // External jump + update() must release follow synchronously
    metrics.scrollTop = 100
    result.update()
    expect(result.isAtBottom.value).toBe(false)

    metrics.scrollHeight = 1400
    result.stickIfNeeded()
    expect(scrollTo).not.toHaveBeenCalled()

    // Clear ref synchronously right before disposing scope — listeners on el must still be removed
    const removeSpy = vi.spyOn(el, 'removeEventListener')
    containerRef.value = null
    stop()
    expect(removeSpy).toHaveBeenCalledWith('scroll', expect.any(Function), { passive: true })
  })

  it('sticks in the frame a resize is observed, without waiting for rAF', async () => {
    const resize = installResizeObserverMock()
    const { el, metrics, scrollTo } = createScrollContainer({
      scrollHeight: 2000,
      clientHeight: 800,
      scrollTop: 0,
    })

    const { stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    expect(metrics.scrollTop).toBe(1200)
    scrollTo.mockClear()

    metrics.scrollHeight = 2100
    resize.fireAll()

    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(metrics.scrollTop).toBe(1300)

    stop()
  })

  it('watches attribute changes on the content so class-driven layout changes stick', async () => {
    const observed: MutationObserverInit[] = []

    vi.stubGlobal(
      'MutationObserver',
      class {
        observe(_el: Element, options?: MutationObserverInit) {
          observed.push(options ?? {})
        }

        disconnect() {}
      },
    )

    const { el } = createScrollContainer({ scrollHeight: 1000, clientHeight: 400, scrollTop: 0 })
    const { stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()

    expect(
      observed.some((options) => {
        return options.attributes === true && options.attributeFilter?.includes('class')
      }),
    ).toBe(true)

    stop()
  })

  it('pauses the content MutationObserver while scrolled away from bottom and resumes at bottom', async () => {
    const events: string[] = []

    vi.stubGlobal(
      'MutationObserver',
      class {
        observe(el: Element) {
          events.push(`observe:${el.tagName}`)
        }

        disconnect() {
          events.push('disconnect')
        }
      },
    )

    const { el, metrics } = createScrollContainer({
      scrollHeight: 1000,
      clientHeight: 400,
      scrollTop: 600,
    })
    const { stop } = runWithScope(() => useStickToBottom(el))
    await nextTick()
    expect(events.filter((entry) => entry.startsWith('observe:')).length).toBeGreaterThan(0)

    events.length = 0
    el.dispatchEvent(new WheelEvent('wheel', { deltaY: -120 }))
    metrics.scrollTop = 100
    el.dispatchEvent(new Event('scroll'))
    await nextTick()
    expect(events).toContain('disconnect')

    events.length = 0
    metrics.scrollTop = 600
    el.dispatchEvent(new Event('scroll'))
    await nextTick()
    expect(events.filter((entry) => entry.startsWith('observe:')).length).toBeGreaterThan(0)

    stop()
  })
})
