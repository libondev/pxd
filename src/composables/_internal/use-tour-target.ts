import type { TourStep } from '../../components/tour/types'
import type { MaybeRefOrGetter } from 'vue'
import { computed, onBeforeUnmount, shallowRef, toValue } from 'vue'
import { getElement, getStyle, resolveScrollBehavior } from '../../utils/dom.js'
import { caf, cachedOff, cachedOn, raf } from '../../utils/event.js'
import { isServer } from '../../utils/is.js'
import { useIntersectionObserver } from '../use-intersection-observer.js'

export interface TourRect {
  top: number
  left: number
  width: number
  height: number
}

export interface UseTourTargetOptions {
  step: MaybeRefOrGetter<TourStep | undefined>
  motionReduced: MaybeRefOrGetter<boolean>
  onMissingTarget: (index: number) => void
  onError: (error: unknown, index: number) => void
  onResolved: () => void
}

const ZERO_RECT: TourRect = { top: 0, left: 0, width: 0, height: 0 }

function isSameRect(a: TourRect, b: TourRect) {
  return a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height
}

/**
 * Resolves the rect of the current step target and keeps it in sync while the
 * target is in the viewport. `beforeEnter` runs before the target is resolved,
 * and the scroll into view happens once the element is known.
 */
export function useTourTarget(options: UseTourTargetOptions) {
  const { step, motionReduced, onMissingTarget, onError, onResolved } = options

  const rect = shallowRef<TourRect>(ZERO_RECT)
  const targetRadius = shallowRef('')
  const hasTarget = shallowRef(false)
  const isLoading = shallowRef(false)
  const targetEl = shallowRef<HTMLElement | null>(null)

  let token = 0
  let currentRect: TourRect = ZERO_RECT
  let animationFrame = 0
  let active = false
  let inView = true

  const isCentered = computed(() => !hasTarget.value)

  function centeredRect(): TourRect {
    if (isServer()) {
      return ZERO_RECT
    }

    return {
      top: window.innerHeight / 2,
      left: window.innerWidth / 2,
      width: 0,
      height: 0,
    }
  }

  function applyRect(nextRect: TourRect) {
    if (isSameRect(currentRect, nextRect)) {
      return false
    }

    currentRect = nextRect
    rect.value = nextRect

    return true
  }

  function measure() {
    const el = targetEl.value

    if (!el) {
      applyRect(centeredRect())

      return
    }

    const { top, left, width, height } = el.getBoundingClientRect()

    if (!applyRect({ top, left, width, height })) {
      return
    }

    const radius = getStyle(el).borderRadius

    if (radius !== targetRadius.value) {
      targetRadius.value = radius
    }
  }

  function startLoop() {
    if (isServer() || animationFrame || !active || !inView || document.hidden) {
      return
    }

    animationFrame = raf(tick)
  }

  function stopLoop() {
    if (!animationFrame) {
      return
    }

    caf(animationFrame)
    animationFrame = 0
  }

  function tick() {
    animationFrame = 0

    if (!active || !inView || document.hidden) {
      return
    }

    measure()
    animationFrame = raf(tick)
  }

  function onVisibilityChange() {
    if (document.hidden) {
      stopLoop()

      return
    }

    if (active && inView) {
      measure()
      startLoop()
    }
  }

  function detach() {
    stopLoop()
    active = false
    targetEl.value = null
    targetRadius.value = ''
    hasTarget.value = false
    applyRect(ZERO_RECT)
  }

  function center() {
    stopLoop()
    active = true
    inView = true
    targetEl.value = null
    targetRadius.value = ''
    hasTarget.value = false
    applyRect(centeredRect())
    startLoop()
  }

  /**
   * Points the highlight at the element currently registered for the step.
   * A step without a target collapses to a zero-size frame at the viewport
   * centre, which reads as a full-screen intro panel.
   */
  function attachTarget(el: HTMLElement | null, currentToken: number) {
    if (currentToken !== token) {
      return
    }

    if (!el) {
      center()
      onResolved()

      return
    }

    stopLoop()
    targetEl.value = el
    hasTarget.value = true
    active = true
    inView = true
    measure()
    startLoop()
    onResolved()
  }

  async function goTo(index: number) {
    const currentToken = ++token
    const currentStep = toValue(step)

    isLoading.value = true

    if (currentStep?.beforeEnter) {
      try {
        await currentStep.beforeEnter({ index, step: currentStep })
      } catch (error) {
        if (currentToken !== token) {
          return
        }

        isLoading.value = false
        onError(error, index)

        return
      }
    }

    if (currentToken !== token) {
      return
    }

    isLoading.value = false

    if (!currentStep?.target) {
      attachTarget(null, currentToken)

      return
    }

    try {
      const el = getElement(currentStep.target) as HTMLElement | null

      if (!el) {
        onMissingTarget(index)

        return
      }

      attachTarget(el, currentToken)

      if (currentToken !== token) {
        return
      }

      el.scrollIntoView({
        block: 'center',
        behavior: resolveScrollBehavior('auto', motionReduced),
      })
    } catch (error) {
      if (currentToken !== token) {
        return
      }

      isLoading.value = false
      onError(error, index)
    }
  }

  function cancel() {
    token++
    isLoading.value = false
    detach()
  }

  const { stop } = useIntersectionObserver(targetEl, ([{ entry }]) => {
    inView = entry.isIntersecting

    if (!inView) {
      stopLoop()

      return
    }

    if (!active || document.hidden) {
      return
    }

    measure()
    startLoop()
  })

  if (!isServer()) {
    cachedOn(document, 'visibilitychange', onVisibilityChange)
  }

  onBeforeUnmount(() => {
    cancel()
    stop()
    cachedOff(document, 'visibilitychange', onVisibilityChange)
  })

  return {
    rect,
    targetRadius,
    hasTarget,
    isCentered,
    isLoading,
    goTo,
    cancel,
  }
}
