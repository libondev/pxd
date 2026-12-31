import type { Nullable } from '../types/shared/utils'
import type { MaybeRefOrGetter, ShallowRef } from 'vue'
import { onScopeDispose, shallowRef, toValue, watch } from 'vue'
import { getElement } from '../utils/dom.js'
import { caf, cachedOn, raf } from '../utils/event.js'
import { isServer } from '../utils/is.js'
import { useMutationObserver } from './use-mutation-observer.js'
import { useResizeObserver } from './use-resize-observer.js'

const INTERACTION_QUIET_MS = 350
const UPWARD_GESTURE_MS = 250
const USER_INTENT_MS = 300
const SUBPIXEL_SLACK = 1
const SETTLE_QUIET_FRAMES = 3
const MAX_SETTLE_FRAMES = 30

const UPWARD_SCROLL_KEYS = new Set(['ArrowUp', 'PageUp', 'Home'])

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

function isUpwardScrollKey(event: KeyboardEvent): boolean {
  return (
    UPWARD_SCROLL_KEYS.has(event.key) ||
    (event.shiftKey && (event.key === ' ' || event.key === 'Spacebar'))
  )
}

function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT')
  )
}

function hasInnerUpwardScroller(target: EventTarget | null, container: HTMLElement): boolean {
  let node = target instanceof Element ? target : null

  while (node && node !== container) {
    if (node.scrollHeight > node.clientHeight + SUBPIXEL_SLACK) {
      const { overflowY, overscrollBehaviorY } = getComputedStyle(node)

      if (
        (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
        (node.scrollTop > 0 || overscrollBehaviorY === 'contain' || overscrollBehaviorY === 'none')
      ) {
        return true
      }
    }

    node = node.parentElement
  }

  return false
}

/**
 * Keeps a scroll container pinned to its bottom while content grows, releasing follow on an
 * unexplained upward move and resuming once the viewport returns to the bottom.
 */
export function useStickToBottom(
  container: MaybeRefOrGetter<Nullable<HTMLElement>>,
  contentEl?: MaybeRefOrGetter<Nullable<HTMLElement>>,
  options: UseStickToBottomOptions = {},
): UseStickToBottomReturn {
  const { threshold = 16, enabled = true, action = null } = options

  const isAtBottom = shallowRef(true)
  const isFollowing = shallowRef(true)

  let cleanups: Array<() => void> = []
  let following = true
  let writingBottom = false

  function setFollowing(next: boolean) {
    following = next
    isFollowing.value = next
  }

  let lastTop = 0
  let lastHeight = 0
  let lastClientHeight = 0

  let upwardTravel = 0
  let upwardStartBottom = 0

  let judgeFrame = 0
  let judgeBottom = 0

  let settleFrame = 0
  let settleQuietRuns = 0
  let settleTotalRuns = 0
  let settleHeight = -1

  let quietUntil = 0
  let userIntentUntil = 0
  let upwardGestureUntil = 0
  let deferTimer = 0
  let lastTouchY: number | null = null

  const getContainerEl = () => getElement(toValue(container))
  const getContentEl = () => getElement(toValue(contentEl)) ?? getContainerEl()
  const getActionEl = () => getElement(toValue(action))
  const getBottomTop = (el: HTMLElement) => Math.max(0, el.scrollHeight - el.clientHeight)
  const isAtPhysicalBottom = (el: HTMLElement, top: number) =>
    getBottomTop(el) - top <= SUBPIXEL_SLACK
  const measureAtBottom = (el: HTMLElement, top = el.scrollTop) =>
    el.scrollHeight - top - el.clientHeight <= toValue(threshold)
  const isUpwardGestureActive = () =>
    upwardGestureUntil > 0 && performance.now() < upwardGestureUntil
  const hasUserIntent = () => {
    const now = performance.now()
    return (
      (userIntentUntil > 0 && now < userIntentUntil) ||
      (upwardGestureUntil > 0 && now < upwardGestureUntil)
    )
  }

  function syncSnapshot(
    el: HTMLElement,
    top = el.scrollTop,
    height = el.scrollHeight,
    clientHeight = el.clientHeight,
  ) {
    lastTop = top
    lastHeight = height
    lastClientHeight = clientHeight
  }

  function resetUpwardTravel() {
    upwardTravel = 0
    upwardStartBottom = 0
  }

  function syncFollowing(el: HTMLElement, atBottom: boolean, top?: number) {
    setFollowing(atBottom)
    isAtBottom.value = atBottom
    syncSnapshot(el, top)
  }

  function clearUpwardGesture() {
    upwardGestureUntil = 0
    if (deferTimer) {
      window.clearTimeout(deferTimer)
      deferTimer = 0
    }
  }

  function deferStick() {
    if (isServer()) {
      return
    }
    if (deferTimer) {
      window.clearTimeout(deferTimer)
    }
    deferTimer = window.setTimeout(() => {
      deferTimer = 0
      upwardGestureUntil = 0
      stickIfNeeded()
    }, UPWARD_GESTURE_MS)
  }

  function markUpwardGesture() {
    const now = performance.now()
    userIntentUntil = now + USER_INTENT_MS
    upwardGestureUntil = now + UPWARD_GESTURE_MS
    if (deferTimer) {
      deferStick()
    }
  }

  function cancelJudge() {
    if (judgeFrame) {
      caf(judgeFrame)
      judgeFrame = 0
    }
    resetUpwardTravel()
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

  function releaseFollow() {
    cancelJudge()
    cancelSettle()
    clearUpwardGesture()
    setFollowing(false)
    isAtBottom.value = false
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

  function writeBottom(el: HTMLElement, bottom: number, settle = true, resetBudget = true) {
    cancelJudge()
    clearUpwardGesture()
    quietUntil = 0

    writingBottom = true
    try {
      el.scrollTo({ top: bottom, behavior: 'instant' })
    } finally {
      writingBottom = false
    }

    const height = el.scrollHeight
    syncSnapshot(el, el.scrollTop, height, el.clientHeight)
    isAtBottom.value = true

    if (settle) {
      scheduleSettle(height, resetBudget)
    }
  }

  function absorbUpward(el: HTMLElement, top: number): 'none' | 'down' | 'user' | 'layout' {
    const prevHeight = lastHeight
    const prevClientHeight = lastClientHeight
    const prevBottom = Math.max(0, prevHeight - prevClientHeight)
    const prevTop = lastTop > prevBottom + SUBPIXEL_SLACK ? prevBottom : lastTop
    const delta = prevTop - top

    if (delta < 0) {
      return 'down'
    }

    if (delta === 0) {
      return 'none'
    }

    const height = el.scrollHeight
    const clientHeight = el.clientHeight
    const bottom = Math.max(0, height - clientHeight)

    syncSnapshot(el, top, height, clientHeight)

    if (bottom - top <= SUBPIXEL_SLACK) {
      cancelJudge()
      return 'none'
    }

    if (hasUserIntent()) {
      if (upwardTravel === 0) {
        upwardStartBottom = prevBottom
      }
      upwardTravel += delta
      return 'user'
    }

    const unexplained = delta - Math.max(prevBottom - bottom, 0)

    if (
      unexplained <= 0 ||
      ((height !== prevHeight || clientHeight !== prevClientHeight) && upwardTravel === 0)
    ) {
      return 'none'
    }

    if (upwardTravel === 0) {
      upwardStartBottom = prevBottom
    }
    upwardTravel += unexplained
    return 'layout'
  }

  function reconcileUpward(el: HTMLElement, top = el.scrollTop): boolean {
    if (!following) {
      return false
    }

    const kind = absorbUpward(el, top)

    if (kind === 'none' || kind === 'down') {
      return false
    }

    cancelSettle()

    if (kind === 'user') {
      markUpwardGesture()
      const limit = toValue(threshold)
      if (upwardTravel > limit && getBottomTop(el) - top > limit) {
        releaseFollow()
      }
      return true
    }

    if (!judgeFrame) {
      judgeBottom = getBottomTop(el)
      judgeFrame = raf(decide)
    }

    return true
  }

  function decide() {
    judgeFrame = 0

    const el = getContainerEl()

    if (!el || !following) {
      resetUpwardTravel()
      return
    }

    const top = el.scrollTop
    const kind = absorbUpward(el, top)

    if (kind === 'down') {
      resetUpwardTravel()
      syncSnapshot(el, top)
      return
    }

    const bottom = getBottomTop(el)
    syncSnapshot(el, top)

    const travel = upwardTravel - Math.max(judgeBottom - bottom, 0)

    if (travel <= 0) {
      resetUpwardTravel()
      stickIfNeeded()
      return
    }

    const limit = toValue(threshold)

    if (travel > limit && bottom - top > limit) {
      releaseFollow()
      return
    }

    upwardTravel = travel

    if (bottom > judgeBottom && !isUpwardGestureActive()) {
      stickIfNeeded()
    }
  }

  function tryStick(el: HTMLElement, fromSettle: boolean): boolean {
    const top = el.scrollTop

    if (reconcileUpward(el, top) || judgeFrame) {
      return false
    }

    if (quietUntil > 0 && performance.now() < quietUntil) {
      if (!measureAtBottom(el, top)) {
        releaseFollow()
      }
      return false
    }

    const height = el.scrollHeight
    const clientHeight = el.clientHeight
    const bottom = Math.max(0, height - clientHeight)

    if (isUpwardGestureActive()) {
      if (bottom - top > SUBPIXEL_SLACK) {
        deferStick()
      }
      return false
    }

    if (upwardTravel > 0 && bottom <= upwardStartBottom) {
      return false
    }

    if (bottom - top > SUBPIXEL_SLACK) {
      if (fromSettle) {
        settleQuietRuns = 0
      }
      writeBottom(el, bottom, true, !fromSettle)
      return false
    }

    resetUpwardTravel()
    syncSnapshot(el, top, height, clientHeight)
    return true
  }

  function settleTick() {
    settleFrame = 0

    const el = getContainerEl()

    if (!el || !following || !toValue(enabled) || judgeFrame) {
      cancelSettle()
      return
    }

    settleTotalRuns++

    if (!tryStick(el, true)) {
      if (!settleFrame) {
        cancelSettle()
      }
      return
    }

    const height = el.scrollHeight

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

  function update() {
    const el = getContainerEl()

    if (!el) {
      return
    }

    const top = el.scrollTop
    const atBottom = measureAtBottom(el, top)

    syncFollowing(el, atBottom, top)

    if (!atBottom) {
      cancelJudge()
      cancelSettle()
      clearUpwardGesture()
    }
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
    setFollowing(true)
    scrollToBottom()
  }

  function stickIfNeeded() {
    const el = getContainerEl()

    if (!el) {
      return
    }

    if (!toValue(enabled)) {
      const atBottom = measureAtBottom(el)
      syncFollowing(el, atBottom)
      return
    }

    if (following && tryStick(el, false)) {
      scheduleSettle(el.scrollHeight, true)
    }
  }

  function handlePointerdown(event: Event) {
    if (!following) {
      return
    }

    const target = event.target

    if (target instanceof Element && getActionEl()?.contains(target)) {
      return
    }

    if (target === getContainerEl()) {
      userIntentUntil = performance.now() + USER_INTENT_MS
      return
    }

    quietUntil = performance.now() + INTERACTION_QUIET_MS
  }

  function handleWheel(event: WheelEvent) {
    if (!following || event.ctrlKey || event.defaultPrevented) {
      return
    }

    const el = getContainerEl()

    if (!el) {
      return
    }

    if (event.deltaY < 0) {
      if (el.scrollTop > 0 && !hasInnerUpwardScroller(event.target, el)) {
        cancelSettle()
        markUpwardGesture()
      }
      return
    }

    if (event.deltaY > 0 && isAtPhysicalBottom(el, el.scrollTop)) {
      clearUpwardGesture()
    }
  }

  function handleTouchStart(event: TouchEvent) {
    lastTouchY = event.touches?.[0]?.clientY ?? null
  }

  function handleTouchMove(event: TouchEvent) {
    if (event.touches && event.touches.length > 1) {
      lastTouchY = null
      return
    }

    const touchY = event.touches?.[0]?.clientY ?? null
    const prevY = lastTouchY
    lastTouchY = touchY

    if (!following) {
      return
    }

    const el = getContainerEl()

    if (
      el &&
      el.scrollTop > 0 &&
      (touchY === null || prevY === null || touchY > prevY) &&
      !hasInnerUpwardScroller(event.target, el)
    ) {
      cancelSettle()
      markUpwardGesture()
    }
  }

  function handleTouchEnd() {
    lastTouchY = null
  }

  function handleKeydown(event: KeyboardEvent) {
    if (
      !following ||
      event.defaultPrevented ||
      isEditableTarget(event.target) ||
      !isUpwardScrollKey(event)
    ) {
      return
    }

    if (
      event.currentTarget === window &&
      event.target !== document.body &&
      event.target !== document.documentElement &&
      event.target !== window
    ) {
      return
    }

    const el = getContainerEl()

    if (el && el.scrollTop > 0) {
      cancelSettle()
      markUpwardGesture()
    }
  }

  function handleScroll() {
    const el = getContainerEl()

    if (!el) {
      return
    }

    const top = el.scrollTop
    const height = el.scrollHeight
    const clientHeight = el.clientHeight

    if (writingBottom) {
      syncSnapshot(el, top, height, clientHeight)
      if (!following && measureAtBottom(el, top)) {
        setFollowing(true)
        isAtBottom.value = true
      }
      return
    }

    const prevTop = lastTop
    const prevHeight = lastHeight
    const prevClientHeight = lastClientHeight

    if (reconcileUpward(el, top)) {
      return
    }

    const delta = prevTop - top
    const geometryChanged = height !== prevHeight || clientHeight !== prevClientHeight
    syncSnapshot(el, top, height, clientHeight)

    if (delta < 0) {
      cancelJudge()
      if (measureAtBottom(el, top)) {
        quietUntil = 0
        clearUpwardGesture()
      }
    }

    if (following) {
      if (isAtPhysicalBottom(el, top)) {
        upwardTravel = 0
        upwardStartBottom = 0
      } else if (
        geometryChanged &&
        toValue(enabled) &&
        !judgeFrame &&
        upwardTravel === 0 &&
        !(quietUntil > 0 && performance.now() < quietUntil) &&
        !isUpwardGestureActive()
      ) {
        scheduleSettle(height, false)
      }
      return
    }

    if (measureAtBottom(el, top) || isAtPhysicalBottom(el, top)) {
      quietUntil = 0
      clearUpwardGesture()
      upwardTravel = 0
      upwardStartBottom = 0
      setFollowing(true)
      isAtBottom.value = true
    }
  }

  if (!isServer()) {
    useResizeObserver(() => [getContentEl(), getContainerEl()], stickIfNeeded, {
      box: 'border-box',
    })

    useMutationObserver(
      () => (isFollowing.value && toValue(enabled) ? getContentEl() : null),
      stickIfNeeded,
      {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['style', 'class', 'hidden'],
      },
    )

    useMutationObserver(
      () => getActionEl(),
      () => {
        const el = getContainerEl()
        const actionEl = getActionEl()
        if (el && actionEl && el.contains(actionEl)) {
          stickIfNeeded()
        }
      },
      {
        attributes: true,
        subtree: true,
        attributeFilter: ['style', 'class', 'hidden'],
      },
    )

    const unbindAll = () => {
      cleanups.forEach((fn) => fn())
      cleanups = []
    }

    const stopContainerWatch = watch(
      getContainerEl,
      (el) => {
        unbindAll()
        cancelJudge()
        cancelSettle()
        clearUpwardGesture()
        quietUntil = 0
        userIntentUntil = 0
        lastTouchY = null

        if (!el) {
          return
        }

        syncSnapshot(el)
        cleanups = [
          cachedOn(el, 'scroll', handleScroll, { passive: true }),
          cachedOn(el, 'pointerdown', handlePointerdown),
          cachedOn(el, 'wheel', handleWheel, { passive: true }),
          cachedOn(el, 'touchstart', handleTouchStart, { passive: true }),
          cachedOn(el, 'touchmove', handleTouchMove, { passive: true }),
          cachedOn(el, 'touchend', handleTouchEnd, { passive: true }),
          cachedOn(el, 'touchcancel', handleTouchEnd, { passive: true }),
          cachedOn(el, 'keydown', handleKeydown),
          cachedOn(window, 'keydown', handleKeydown),
        ]

        if (toValue(enabled)) {
          isAtBottom.value = measureAtBottom(el)
          stickIfNeeded()
        } else {
          const atBottom = measureAtBottom(el)
          setFollowing(atBottom)
          isAtBottom.value = atBottom
        }
      },
      {
        immediate: true,
        flush: 'post',
      },
    )

    const stopEnabledWatch = watch(
      () => toValue(enabled),
      (isEnabled) => {
        const el = getContainerEl()

        if (!el) {
          return
        }

        if (!isEnabled) {
          cancelSettle()
          clearUpwardGesture()
        }

        const atBottom = measureAtBottom(el)
        setFollowing(atBottom)
        isAtBottom.value = atBottom
        syncSnapshot(el)
      },
    )

    onScopeDispose(() => {
      cancelJudge()
      cancelSettle()
      clearUpwardGesture()
      lastTouchY = null
      unbindAll()
      stopContainerWatch()
      stopEnabledWatch()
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
