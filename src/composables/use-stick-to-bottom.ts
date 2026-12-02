import type { Nullable } from '../types/shared/utils'
import type { MaybeRefOrGetter, ShallowRef } from 'vue'
import { onScopeDispose, shallowRef, toValue, watch } from 'vue'
import { getElement } from '../utils/dom.js'
import { caf, cachedOff, cachedOn, raf, throttleByRaf } from '../utils/event.js'
import { isServer } from '../utils/is.js'
import { useMutationObserver } from './use-mutation-observer.js'
import { useResizeObserver } from './use-resize-observer.js'

const INTERACTION_QUIET_MS = 350
const MAX_VERIFY_FRAMES = 6

// On fractional DPR (e.g. 1.25), max scrollTop can sit within 1px of the rounded integer
// `scrollHeight - clientHeight`; treat that rounding slack as already at the bottom.
const SUBPIXEL_SLACK = 1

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
  let upwardDelta = 0
  let quietUntil = 0
  let judgeFrame = 0
  let judgeHeight = 0
  let verifyFrame = 0
  let verifyHeight = -1
  let verifyRuns = 0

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

  function cancelJudge() {
    if (judgeFrame) {
      caf(judgeFrame)
      judgeFrame = 0
    }

    upwardDelta = 0
  }

  function cancelVerify() {
    if (verifyFrame) {
      caf(verifyFrame)
      verifyFrame = 0
    }

    verifyRuns = 0
  }

  function verifyTick() {
    verifyFrame = 0

    const el = getContainerEl()

    if (!el || !following || !toValue(enabled) || judgeFrame) {
      verifyRuns = 0
      return
    }

    const top = el.scrollTop

    if (trackUpward(el, top)) {
      return
    }

    if (quietUntil && performance.now() < quietUntil) {
      verifyRuns = 0
      return
    }

    const height = el.scrollHeight
    const bottom = Math.max(0, height - el.clientHeight)

    if (bottom - top > SUBPIXEL_SLACK) {
      writeBottom(el, bottom)
    } else if (height !== verifyHeight && verifyRuns < MAX_VERIFY_FRAMES) {
      // Geometry moved again in this frame (e.g. virtual row re-measure); check once more next frame
      verifyHeight = height
      verifyRuns++
      verifyFrame = raf(verifyTick)
    } else {
      verifyRuns = 0
    }
  }

  function scheduleVerify(height: number) {
    verifyHeight = height

    if (!verifyFrame && verifyRuns < MAX_VERIFY_FRAMES) {
      verifyRuns++
      verifyFrame = raf(verifyTick)
    }
  }

  function writeBottom(el: HTMLElement, bottom: number, verify = true) {
    cancelJudge()
    quietUntil = 0

    el.scrollTo({ top: bottom, behavior: 'instant' })
    lastScrollTop = el.scrollTop
    isAtBottom.value = true

    if (verify) {
      // Re-check once on the next frame in case post-write layout / virtual re-measure grew the range
      scheduleVerify(el.scrollHeight)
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

    lastScrollTop = top

    // Clamped to the new bottom after content shrank — not a user scroll up
    if (isAtPhysicalBottom(el, top)) {
      upwardDelta = 0
      return false
    }

    cancelVerify()
    upwardDelta += delta

    if (!judgeFrame) {
      judgeHeight = el.scrollHeight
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
    const liveDelta = lastScrollTop - top

    if (liveDelta > 0) {
      lastScrollTop = top

      if (!isAtPhysicalBottom(el, top)) {
        upwardDelta += liveDelta
      } else {
        upwardDelta = 0
      }
    }

    const height = el.scrollHeight
    const travel = upwardDelta - Math.max(judgeHeight - height, 0)

    if (travel <= 0) {
      upwardDelta = 0
      stickIfNeeded()
      return
    }

    const limit = toValue(threshold)

    if (travel <= limit || height - top - el.clientHeight <= limit) {
      if (judgeHeight < height) {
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

    cancelVerify()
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
      verifyRuns = 0
      writeBottom(el, bottom)
    } else {
      // Content may still be measuring (virtual items, fonts, deferred layout); verify next frame
      verifyRuns = 0
      scheduleVerify(height)
    }
  }

  function handlePointerdown(event: Event) {
    const target = event.target

    if (target === getContainerEl()) {
      return
    }

    if (target instanceof Element && getActionEl()?.contains(target)) {
      return
    }

    quietUntil = performance.now() + INTERACTION_QUIET_MS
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
    lastScrollTop = top

    if (delta < 0) {
      upwardDelta = 0
    }

    if (following) {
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

    const stopWatch = watch(
      getContainerEl,
      (el, oldEl) => {
        if (oldEl) {
          cachedOff(oldEl, 'scroll', handleScroll, { passive: true })
          cachedOff(oldEl, 'pointerdown', handlePointerdown)
        }

        cancelJudge()
        cancelVerify()
        scheduleStick.cancel()
        quietUntil = 0

        if (!el) {
          return
        }

        lastScrollTop = el.scrollTop
        cachedOn(el, 'scroll', handleScroll, { passive: true })
        cachedOn(el, 'pointerdown', handlePointerdown)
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
      cancelVerify()
      scheduleStick.cancel()

      const el = getContainerEl()

      if (el) {
        cachedOff(el, 'scroll', handleScroll, { passive: true })
        cachedOff(el, 'pointerdown', handlePointerdown)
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
