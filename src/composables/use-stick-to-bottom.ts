import type { Nullable } from '../types/shared/utils'
import type { MaybeRefOrGetter, ShallowRef } from 'vue'
import { onScopeDispose, shallowRef, toValue, watch } from 'vue'
import { getElement } from '../utils/dom.js'
import { caf, cachedOff, cachedOn, raf, throttleByRaf } from '../utils/event.js'
import { isServer } from '../utils/is.js'
import { useMutationObserver } from './use-mutation-observer.js'
import { useResizeObserver } from './use-resize-observer.js'

const INTERACTION_QUIET_MS = 350

// On fractional DPR (e.g. 1.25), max scrollTop can sit within 1px of the rounded integer
// `scrollHeight - clientHeight`; treat that rounding slack as already at the bottom.
const SUBPIXEL_SLACK = 1

// Keep checking across frames until layout has been completely quiet for this many consecutive
// frames (covers async Suspense resolves, content-visibility re-measurements, virtual row resizes,
// and image/font reflows that settle after a write without triggering another observer callback).
const SETTLE_QUIET_FRAMES = 3
const MAX_SETTLE_FRAMES = 30

// A browser wheel / touch / scrollbar / keyboard input marks a real user scroll intent.
// Programmatic/browser layout shifts (scroll-anchoring, content-visibility: auto, virtualizer
// corrections) do not fire user scroll inputs, so gating follow-release when geometry is also
// changing prevents false follow drops during long async/content-visibility renders.
const USER_INTENT_MS = 250

const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
  'Spacebar',
])

export interface UseStickToBottomOptions {
  threshold?: MaybeRefOrGetter<number>
  enabled?: MaybeRefOrGetter<boolean>
  /** Sticky bar inside the container: pointerdowns there are ignored, and hiding it shifts the scroll range. */
  action?: MaybeRefOrGetter<Nullable<HTMLElement>>
}

export interface UseStickToBottomReturn {
  isAtBottom: ShallowRef<boolean>
  scrollToBottom: () => void
  forceStickToBottom: () => void
  stickIfNeeded: () => void
  update: () => void
}

/**
 * Keeps a scroll container pinned to its bottom while content grows, releasing follow on an
 * unexplained upward move and resuming once the viewport returns to the bottom.
 */
export function useStickToBottom(
  container: MaybeRefOrGetter<Nullable<HTMLElement>>,
  content?: MaybeRefOrGetter<Nullable<HTMLElement>>,
  options: UseStickToBottomOptions = {},
): UseStickToBottomReturn {
  const { threshold = 16, enabled = true, action = null } = options

  const isAtBottom = shallowRef(true)

  let following = true
  let lastScrollTop = 0
  let lastScrollHeight = 0
  let upwardDelta = 0
  let quietUntil = 0
  let userIntentUntil = 0
  let pointerScrollActive = false
  let judgeFrame = 0
  let judgeHeight = 0
  let settleFrame = 0
  let settleQuietRuns = 0
  let settleTotalRuns = 0
  let settleHeight = -1

  function getContainerEl() {
    return getElement(toValue(container))
  }

  function getContentEl() {
    return getElement(toValue(content)) ?? getContainerEl()
  }

  function getActionEl() {
    return getElement(toValue(action))
  }

  function getBottomTop(el: HTMLElement) {
    return Math.max(0, el.scrollHeight - el.clientHeight)
  }

  function isAtPhysicalBottom(el: HTMLElement, top: number) {
    return getBottomTop(el) - top <= SUBPIXEL_SLACK
  }

  function measureAtBottom(el: HTMLElement, top = el.scrollTop) {
    return el.scrollHeight - top - el.clientHeight <= toValue(threshold)
  }

  function hasRecentUserIntent() {
    return pointerScrollActive || (userIntentUntil > 0 && performance.now() < userIntentUntil)
  }

  function markUserIntent() {
    userIntentUntil = performance.now() + USER_INTENT_MS
  }

  function syncSnapshot(el: HTMLElement, top = el.scrollTop, height = el.scrollHeight) {
    lastScrollTop = top
    lastScrollHeight = height
  }

  function cancelJudge() {
    if (judgeFrame) {
      caf(judgeFrame)
      judgeFrame = 0
    }

    upwardDelta = 0
  }

  function cancelSettle() {
    if (settleFrame) {
      caf(settleFrame)
      settleFrame = 0
    }

    settleQuietRuns = 0
    settleTotalRuns = 0
    settleHeight = -1
  }

  function scheduleSettle(height: number, resetBudget = false) {
    if (resetBudget) {
      settleTotalRuns = 0
      settleQuietRuns = 0
    }

    settleHeight = height

    if (!settleFrame && settleTotalRuns < MAX_SETTLE_FRAMES) {
      settleFrame = raf(settleTick)
    }
  }

  function settleTick() {
    settleFrame = 0

    const el = getContainerEl()

    if (!el || !following || !toValue(enabled) || judgeFrame) {
      cancelSettle()
      return
    }

    const top = el.scrollTop

    if (trackUpward(el, top)) {
      return
    }

    if (quietUntil && performance.now() < quietUntil) {
      if (!measureAtBottom(el, top)) {
        following = false
        isAtBottom.value = false
      }
      cancelSettle()
      return
    }

    settleTotalRuns++

    const height = el.scrollHeight
    const bottom = Math.max(0, height - el.clientHeight)

    if (bottom - top > SUBPIXEL_SLACK) {
      settleQuietRuns = 0
      writeBottom(el, bottom, true, false)
      return
    }

    syncSnapshot(el, top, height)

    if (height !== settleHeight) {
      settleHeight = height
      settleQuietRuns = 0
    } else {
      settleQuietRuns++
    }

    if (settleQuietRuns < SETTLE_QUIET_FRAMES && settleTotalRuns < MAX_SETTLE_FRAMES) {
      settleFrame = raf(settleTick)
    } else {
      cancelSettle()
    }
  }

  function writeBottom(el: HTMLElement, bottom: number, settle = true, resetBudget = true) {
    cancelJudge()
    quietUntil = 0

    el.scrollTo({ top: bottom, behavior: 'instant' })
    const height = el.scrollHeight
    syncSnapshot(el, el.scrollTop, height)
    isAtBottom.value = true

    if (settle) {
      scheduleSettle(height, resetBudget)
    }
  }

  /**
   * Reconciles live `scrollTop` against `lastScrollTop`. Any caller (scroll listener, observer, or
   * external geometry notification) runs this first so an upward move that landed ahead of our
   * `scroll` event is queued for judgement instead of being overwritten by a stick.
   */
  function trackUpward(el: HTMLElement, top = el.scrollTop): boolean {
    const delta = lastScrollTop - top

    if (delta <= 0 || !following) {
      return false
    }

    const height = el.scrollHeight
    const prevHeight = lastScrollHeight
    const shrink = Math.max(prevHeight - height, 0)
    syncSnapshot(el, top, height)

    // Clamped to the new bottom after content shrank — not a user scroll up
    if (isAtPhysicalBottom(el, top)) {
      upwardDelta = 0
      return false
    }

    // Already explained by content shrinking above/around the viewport (e.g. scroll-anchoring +
    // content-visibility: auto) — not a user scroll up
    const unexplained = delta - shrink

    if (unexplained <= 0) {
      return false
    }

    // If geometry itself shifted (e.g. content-visibility / anchor / async markdown reflow) while
    // the user did not initiate a scroll gesture, do not treat the browser's compensation as a
    // user scroll-away. Pure scrollTop moves with unchanged height still enter judgement.
    if (height !== prevHeight && !hasRecentUserIntent()) {
      upwardDelta = 0
      return false
    }

    cancelSettle()
    upwardDelta += unexplained

    if (!judgeFrame) {
      judgeHeight = height
      judgeFrame = raf(decide)
    }

    return true
  }

  function decide() {
    judgeFrame = 0

    const el = getContainerEl()

    if (!el || !following) {
      upwardDelta = 0
      return
    }

    const top = el.scrollTop
    const height = el.scrollHeight
    const prevHeight = lastScrollHeight
    const liveDelta = lastScrollTop - top

    if (liveDelta > 0) {
      const shrink = Math.max(prevHeight - height, 0)
      syncSnapshot(el, top, height)

      if (isAtPhysicalBottom(el, top)) {
        upwardDelta = 0
      } else {
        const unexplained = liveDelta - shrink

        if (unexplained > 0 && (height === prevHeight || hasRecentUserIntent())) {
          upwardDelta += unexplained
        }
      }
    } else {
      syncSnapshot(el, top, height)
    }

    const travel = upwardDelta - Math.max(judgeHeight - height, 0)

    if (travel <= 0) {
      upwardDelta = 0
      stickIfNeeded()
      return
    }

    const limit = toValue(threshold)

    if (travel <= limit || height - top - el.clientHeight <= limit) {
      if (judgeHeight < height || Math.max(0, height - el.clientHeight) - top > SUBPIXEL_SLACK) {
        stickIfNeeded()
      }
      return
    }

    upwardDelta = 0
    following = false
    isAtBottom.value = false
  }

  function update() {
    const el = getContainerEl()

    if (!el) {
      return
    }

    isAtBottom.value = measureAtBottom(el)
  }

  function scrollToBottom() {
    const el = getContainerEl()

    if (!el) {
      return
    }

    cancelSettle()
    writeBottom(el, getBottomTop(el), following)
  }

  function forceStickToBottom() {
    following = true
    scrollToBottom()
  }

  function stickIfNeeded() {
    const el = getContainerEl()

    if (!el || !following || !toValue(enabled)) {
      return
    }

    const top = el.scrollTop

    if (trackUpward(el, top) || judgeFrame) {
      return
    }

    if (quietUntil && performance.now() < quietUntil) {
      if (!measureAtBottom(el, top)) {
        following = false
        isAtBottom.value = false
      }
      return
    }

    const height = el.scrollHeight
    const bottom = Math.max(0, height - el.clientHeight)

    if (bottom - top > SUBPIXEL_SLACK) {
      writeBottom(el, bottom)
    } else {
      syncSnapshot(el, top, height)
      scheduleSettle(height, true)
    }
  }

  function handlePointerdown(event: Event) {
    const target = event.target

    if (target === getContainerEl()) {
      // Pressing the container itself targets the native scrollbar or empty gutter: mark scroll
      // intent without opening the content-interaction quiet window.
      pointerScrollActive = true
      markUserIntent()
      return
    }

    if (target instanceof Element && getActionEl()?.contains(target)) {
      return
    }

    quietUntil = performance.now() + INTERACTION_QUIET_MS
  }

  function handlePointerEnd() {
    if (pointerScrollActive) {
      pointerScrollActive = false
      markUserIntent()
    }
  }

  function handleWheel(event: WheelEvent) {
    if (event.deltaY < 0) {
      markUserIntent()
    }
  }

  function handleTouchMove() {
    markUserIntent()
  }

  function handleKeydown(event: KeyboardEvent) {
    if (SCROLL_KEYS.has(event.key)) {
      markUserIntent()
    }
  }

  function handleScroll() {
    const el = getContainerEl()

    if (!el) {
      return
    }

    const top = el.scrollTop

    if (quietUntil && measureAtBottom(el, top)) {
      quietUntil = 0
    }

    if (trackUpward(el, top)) {
      return
    }

    const delta = lastScrollTop - top
    const height = el.scrollHeight
    syncSnapshot(el, top, height)

    if (delta < 0) {
      upwardDelta = 0
    }

    if (following) {
      const bottom = Math.max(0, height - el.clientHeight)

      if (
        toValue(enabled) &&
        !judgeFrame &&
        !(quietUntil && performance.now() < quietUntil) &&
        bottom - top > SUBPIXEL_SLACK
      ) {
        scheduleSettle(height, false)
      }

      return
    }

    if (measureAtBottom(el, top)) {
      following = true
      isAtBottom.value = true
    }
  }

  if (!isServer()) {
    const scheduleStick = throttleByRaf(stickIfNeeded)

    useResizeObserver(() => [getContentEl(), getContainerEl()], scheduleStick)

    useMutationObserver(() => getContentEl(), stickIfNeeded, {
      childList: true,
      subtree: true,
      characterData: true,
    })

    useMutationObserver(() => getActionEl(), stickIfNeeded, {
      attributes: true,
      subtree: true,
      attributeFilter: ['style', 'class', 'hidden'],
    })

    const bindContainer = (el: HTMLElement) => {
      cachedOn(el, 'scroll', handleScroll, { passive: true })
      cachedOn(el, 'pointerdown', handlePointerdown)
      cachedOn(el, 'wheel', handleWheel, { passive: true })
      cachedOn(el, 'touchmove', handleTouchMove, { passive: true })
      cachedOn(el, 'keydown', handleKeydown, { passive: true })
      cachedOn(window, 'pointerup', handlePointerEnd, { passive: true })
      cachedOn(window, 'pointercancel', handlePointerEnd, { passive: true })
    }

    const unbindContainer = (el: HTMLElement) => {
      cachedOff(el, 'scroll', handleScroll, { passive: true })
      cachedOff(el, 'pointerdown', handlePointerdown)
      cachedOff(el, 'wheel', handleWheel, { passive: true })
      cachedOff(el, 'touchmove', handleTouchMove, { passive: true })
      cachedOff(el, 'keydown', handleKeydown, { passive: true })
      cachedOff(window, 'pointerup', handlePointerEnd, { passive: true })
      cachedOff(window, 'pointercancel', handlePointerEnd, { passive: true })
    }

    const stopWatch = watch(
      getContainerEl,
      (el, oldEl) => {
        if (oldEl) {
          unbindContainer(oldEl)
        }

        cancelJudge()
        cancelSettle()
        scheduleStick.cancel()
        quietUntil = 0
        userIntentUntil = 0
        pointerScrollActive = false

        if (!el) {
          return
        }

        syncSnapshot(el)
        bindContainer(el)
        update()
        stickIfNeeded()
      },
      {
        immediate: true,
        flush: 'post',
      },
    )

    onScopeDispose(() => {
      cancelJudge()
      cancelSettle()
      scheduleStick.cancel()
      pointerScrollActive = false

      const el = getContainerEl()

      if (el) {
        unbindContainer(el)
      }

      stopWatch()
    })
  }

  return {
    isAtBottom,
    scrollToBottom,
    forceStickToBottom,
    stickIfNeeded,
    update,
  }
}
