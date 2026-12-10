import type { ComponentPosition, PopoverTrigger } from '../../types/shared/props'
import type { VirtualElement } from '@floating-ui/dom'
import type { CSSProperties, MaybeRefOrGetter, Ref, ShallowRef } from 'vue'
import {
  arrow,
  autoUpdate,
  computePosition,
  flip,
  hide as floatingHide,
  shift,
  size,
} from '@floating-ui/dom'
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, toValue, watch } from 'vue'
import { withResolvers } from '../../utils/_internal/promise.js'
import { caf, raf, throttleByRaf } from '../../utils/event.js'
import { getCssUnitValue, toArray } from '../../utils/format.js'
import { getUniqueId } from '../../utils/helper.js'
import { useOutsideClick } from '../use-outside-click.js'

export interface PopoverPoint {
  x: number
  y: number
}

export interface PopoverOptions {
  alignPoint?: MaybeRefOrGetter<boolean | undefined>
  ariaTarget?: MaybeRefOrGetter<HTMLElement | null | undefined>
  arrowColor?: MaybeRefOrGetter<string | undefined>
  autoPosition?: MaybeRefOrGetter<boolean | undefined>
  closeOnInvisible?: MaybeRefOrGetter<boolean | undefined>
  closeOnOutsideClick?: MaybeRefOrGetter<boolean | undefined>
  contentRole?: MaybeRefOrGetter<string | undefined>
  destroyDelay?: MaybeRefOrGetter<number | undefined>
  disabled?: MaybeRefOrGetter<boolean | undefined>
  hideDelay?: MaybeRefOrGetter<number | undefined>
  interactive?: MaybeRefOrGetter<boolean | undefined>
  keepHeight?: MaybeRefOrGetter<boolean | undefined>
  keepWidth?: MaybeRefOrGetter<boolean | undefined>
  matchWidth?: MaybeRefOrGetter<boolean | undefined>
  maxHeight?: MaybeRefOrGetter<number | string | undefined>
  maxWidth?: MaybeRefOrGetter<number | string | undefined>
  modelValue?: MaybeRefOrGetter<boolean | undefined>
  offset?: MaybeRefOrGetter<number | undefined>
  position?: MaybeRefOrGetter<ComponentPosition | undefined>
  sheet?: MaybeRefOrGetter<boolean | undefined>
  showArrow?: MaybeRefOrGetter<boolean | undefined>
  showDelay?: MaybeRefOrGetter<number | undefined>
  toggleOnTrigger?: MaybeRefOrGetter<boolean | undefined>
  trigger?: MaybeRefOrGetter<PopoverTrigger | PopoverTrigger[] | undefined>
  triggerSelector?: MaybeRefOrGetter<string | undefined>
  zIndex?: MaybeRefOrGetter<number | string | undefined>
}

export interface PopoverCallbacks {
  onBeforeShow?: () => void
  onVisibleChange?: (visible: boolean) => void
  onShow?: () => void
  onHide?: () => void
  onEscape?: (ev: KeyboardEvent) => void
  onOutsideClick?: (ev: PointerEvent) => void
  onTriggerClick?: (ev: PointerEvent) => void
  onKeydown?: (ev: KeyboardEvent) => void
}

export interface UsePopoverOptions extends PopoverOptions, PopoverCallbacks {
  triggerRef: Ref<HTMLElement | null>
  wrapperRef: Ref<HTMLElement | null>
  containerRef: Ref<HTMLElement | null>
  arrowRef: Ref<HTMLElement | null>
}

const HIDDEN_TRANSFORM = 'translate(0, -200%)'

function createTimer() {
  let timer: ReturnType<typeof setTimeout> | null = null
  let settle: ((done: boolean) => void) | null = null

  return {
    get pending() {
      return timer !== null
    },
    wait(delay: number) {
      const { promise, resolve } = withResolvers<boolean>()
      settle = resolve
      timer = setTimeout(() => {
        timer = null
        settle = null
        resolve(true)
      }, delay)

      return promise
    },
    cancel() {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }

      const prev = settle
      settle = null
      prev?.(false)
    },
  }
}

function createFrameWait() {
  let frameId = 0
  let settle: ((done: boolean) => void) | null = null

  return {
    wait(frames = 2) {
      this.cancel()

      const { promise, resolve } = withResolvers<boolean>()
      settle = resolve

      let remaining = frames
      const tick = () => {
        if (--remaining <= 0) {
          frameId = 0
          settle = null
          resolve(true)
          return
        }

        frameId = raf(tick)
      }

      frameId = raf(tick)
      return promise
    },
    cancel() {
      if (frameId) {
        caf(frameId)
        frameId = 0
      }

      const prev = settle
      settle = null
      prev?.(false)
    },
  }
}

function roundByDPR(value: number) {
  const dpr = window.devicePixelRatio || 1

  return Math.round(value * dpr) / dpr
}

export function usePopover(options: UsePopoverOptions): {
  contentId: string
  isRender: Ref<boolean>
  isVisible: Ref<boolean>
  isRevealed: Ref<boolean>
  activeTriggerRef: ShallowRef<HTMLElement | null>
  activeTriggerIndex: Ref<number>
  localPosition: Ref<ComponentPosition | undefined>
  wrapperStyle: Ref<CSSProperties>
  show: (point?: PopoverPoint) => Promise<void>
  hide: (immediate?: boolean) => Promise<void>
  escape: (ev: KeyboardEvent) => void
  updatePosition: () => Promise<void>
  throttledUpdatePosition: (() => void) & { cancel: () => void }
  onTriggerClick: (ev: Event) => void
  onTriggerContextmenu: (ev: PointerEvent) => void
  onTriggerFocusIn: (ev: FocusEvent) => void
  onTriggerFocusOut: (ev: FocusEvent) => void
  onTriggerPointerOver: (ev: PointerEvent) => void
  onTriggerPointerOut: (ev: PointerEvent) => void
  onTriggerPointerMove: (ev: PointerEvent) => void
  onWrapperKeydown: (ev: KeyboardEvent) => void
  onWrapperPointerEnter: () => void
  onWrapperPointerLeave: () => void
} {
  const { triggerRef, wrapperRef, containerRef, arrowRef } = options

  const contentId = getUniqueId()
  const showTimer = createTimer()
  const hideTimer = createTimer()
  const destroyTimer = createTimer()
  const revealFrames = createFrameWait()

  let hideFrame = 0
  let cleanupAutoUpdate: (() => void) | null = null
  let positionSeq = 0
  let showSeq = 0
  let stablePadding: number | null = null

  const throttledUpdatePosition = throttleByRaf(updatePosition)

  const initialOpen = Boolean(toValue(options.modelValue))
  const isRender = shallowRef(initialOpen)
  const isVisible = shallowRef(initialOpen)
  const positionReady = shallowRef(false)
  const activeTriggerRef = shallowRef<HTMLElement | null>(null)
  const activeTriggerIndex = shallowRef(-1)
  const pointerPosition = shallowRef<PopoverPoint | null>(null)
  const pinnedPoint = shallowRef(false)
  const lockedHeight = shallowRef(0)
  const lockedWidth = shallowRef(0)
  const localPosition = shallowRef(toValue(options.position))
  const wrapperTransform = shallowRef(HIDDEN_TRANSFORM)

  const triggerMethods = computed<PopoverTrigger[]>(() => toArray(toValue(options.trigger)))
  const isManual = computed(() => triggerMethods.value.includes('manual'))

  // Reveal waits for the first resolved position so the enter transition never starts at (0, 0).
  const isRevealed = computed(() => isVisible.value && positionReady.value)

  const wrapperStyle = computed<CSSProperties>(() => ({
    '--popover-index': toValue(options.zIndex),
    '--popover-offset': toValue(options.offset),
    '--popover-arrow-color': toValue(options.arrowColor),
    '--popover-max-width': getCssUnitValue(toValue(options.maxWidth), '100%'),
    '--popover-max-height': getCssUnitValue(toValue(options.maxHeight), 'min(50rem, 80svh)'),
    left: 0,
    top: 0,
    transform: wrapperTransform.value,
  }))

  const pointReference: VirtualElement = {
    getBoundingClientRect() {
      const { x = 0, y = 0 } = pointerPosition.value ?? {}

      return {
        x,
        y,
        top: y,
        left: x,
        right: x,
        bottom: y,
        width: 0,
        height: 0,
        toJSON: () => ({}),
      }
    },
  }

  function onOutsidePress(ev: PointerEvent) {
    options.onOutsideClick?.(ev)

    if (!isManual.value && toValue(options.closeOnOutsideClick)) {
      void hide()
    }
  }

  // Press-anchored outside detection: a drag starting inside and releasing outside must not close.
  useOutsideClick(wrapperRef, {
    eventName: 'pointerdown',
    allowList: [triggerRef, wrapperRef],
    enabled: () => isVisible.value,
    onTrigger: onOutsidePress,
  })

  // --- Timers & visibility state ---

  function cancelShow() {
    showSeq++
    showTimer.cancel()
    revealFrames.cancel()
  }

  function cancelHide() {
    caf(hideFrame)
    hideFrame = 0
    hideTimer.cancel()
  }

  function notifyVisibility(visible: boolean) {
    if (isManual.value) {
      return
    }

    options.onVisibleChange?.(visible)

    if (visible) {
      options.onShow?.()
    } else {
      options.onHide?.()
    }
  }

  function hideOnNextFrame() {
    if (hideFrame) {
      return
    }

    hideFrame = raf(() => {
      hideFrame = 0
      void hide()
    })
  }

  // --- Trigger resolution ---

  function hasTrigger(method: PopoverTrigger): boolean {
    return !toValue(options.disabled) && triggerMethods.value.includes(method)
  }

  function getTriggerElements(): HTMLElement[] {
    const selector = toValue(options.triggerSelector)

    if (!selector || !triggerRef.value) {
      return []
    }

    return Array.from(triggerRef.value.querySelectorAll<HTMLElement>(selector))
  }

  function resolveTriggerElement(target: EventTarget | null): HTMLElement | null {
    const selector = toValue(options.triggerSelector)

    if (!selector) {
      return triggerRef.value
    }

    if (!(target instanceof Element) || !triggerRef.value) {
      return null
    }

    const matched = target.closest<HTMLElement>(selector)

    return matched && triggerRef.value.contains(matched) ? matched : null
  }

  function isForeignTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element) || target.closest('[data-popover-ignore]')) {
      return true
    }

    if (target.closest('[data-popover]') === triggerRef.value) {
      return false
    }

    if (isVisible.value) {
      void hide()
    }

    return true
  }

  function resolveTrigger(ev: Event): HTMLElement | null {
    return isForeignTarget(ev.target) ? null : resolveTriggerElement(ev.target)
  }

  function setActiveTrigger(trigger: HTMLElement | null) {
    activeTriggerRef.value = trigger

    if (!toValue(options.triggerSelector)) {
      activeTriggerIndex.value = 0
      return
    }

    activeTriggerIndex.value = trigger ? getTriggerElements().indexOf(trigger) : -1
  }

  function ensureActiveTrigger() {
    if (!toValue(options.triggerSelector)) {
      if (activeTriggerRef.value !== triggerRef.value) {
        setActiveTrigger(triggerRef.value)
      }

      return
    }

    if (!activeTriggerRef.value || !triggerRef.value?.contains(activeTriggerRef.value)) {
      setActiveTrigger(getTriggerElements()[0] ?? null)
    }
  }

  function setPointerPosition(point: PopoverPoint | null, pinned = point !== null) {
    pointerPosition.value = point
    pinnedPoint.value = pinned
  }

  function getReferenceElement(): HTMLElement | VirtualElement {
    if (pointerPosition.value && (pinnedPoint.value || toValue(options.alignPoint))) {
      return pointReference
    }

    ensureActiveTrigger()

    return activeTriggerRef.value || triggerRef.value!
  }

  // --- Positioning & sizing ---

  function syncWidth() {
    const wrapper = wrapperRef.value

    if (!wrapper) {
      return
    }

    ensureActiveTrigger()

    const trigger = activeTriggerRef.value || triggerRef.value

    if (!trigger) {
      return
    }

    const triggerWidth = trigger.getBoundingClientRect().width
    const widthValue = `${triggerWidth}px`

    if (wrapper.style.getPropertyValue('--popover-trigger-width') !== widthValue) {
      wrapper.style.setProperty('--popover-trigger-width', widthValue)
    }

    if (toValue(options.alignPoint) || !toValue(options.matchWidth)) {
      if (wrapper.style.minWidth !== '') {
        wrapper.style.minWidth = ''
      }

      return
    }

    const maxWidth = getCssUnitValue(toValue(options.maxWidth))
    const minWidth = maxWidth ? `min(${triggerWidth}px, ${maxWidth})` : `${triggerWidth}px`

    if (wrapper.style.minWidth !== minWidth) {
      wrapper.style.minWidth = minWidth
    }
  }

  function syncStableHeight(availableHeight?: number) {
    const wrapper = wrapperRef.value
    const container = containerRef.value

    if (!wrapper || !container || !toValue(options.keepHeight) || toValue(options.sheet)) {
      return
    }

    if (stablePadding === null) {
      const style = getComputedStyle(wrapper)
      stablePadding = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0)
    }

    wrapper.style.height = ''

    const contentHeight = container.scrollHeight + stablePadding

    if (isRevealed.value && contentHeight > lockedHeight.value) {
      lockedHeight.value = contentHeight
    }

    const capped =
      availableHeight == null ? lockedHeight.value : Math.min(lockedHeight.value, availableHeight)
    const value = capped > 0 ? `${capped}px` : ''

    if (wrapper.style.height !== value) {
      wrapper.style.height = value
    }
  }

  function syncStableWidth(availableWidth?: number) {
    const wrapper = wrapperRef.value
    const container = containerRef.value

    if (!wrapper || !container || !toValue(options.keepWidth) || toValue(options.sheet)) {
      return
    }

    // Read fresh: the offset padding sits on one side and moves with the placement.
    const style = getComputedStyle(wrapper)
    const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0)

    wrapper.style.width = ''

    const contentWidth = container.scrollWidth + padding

    if (isRevealed.value && contentWidth > lockedWidth.value) {
      lockedWidth.value = contentWidth
    }

    const capped =
      availableWidth == null ? lockedWidth.value : Math.min(lockedWidth.value, availableWidth)
    const value = capped > 0 ? `${capped}px` : ''

    if (wrapper.style.width !== value) {
      wrapper.style.width = value
    }
  }

  function resetStableSize() {
    lockedHeight.value = 0
    lockedWidth.value = 0
    stablePadding = null

    if (wrapperRef.value) {
      wrapperRef.value.style.height = ''
      wrapperRef.value.style.width = ''
    }
  }

  function syncAvailableHeight(wrapper: HTMLElement, availableHeight: number) {
    const value = `${Math.max(0, Math.round(availableHeight))}px`

    if (wrapper.style.getPropertyValue('--popover-available-height') !== value) {
      wrapper.style.setProperty('--popover-available-height', value)
    }
  }

  function getMiddleware() {
    const isAuto = Boolean(toValue(options.autoPosition))
    const isSheet = Boolean(toValue(options.sheet))
    const closeOnInvisible = Boolean(toValue(options.closeOnInvisible))

    return [
      isAuto && flip(),
      shift({ padding: 4, crossAxis: true }),
      isAuto &&
        !isSheet &&
        size({
          padding: 4,
          apply({ availableHeight, elements }) {
            syncAvailableHeight(elements.floating, availableHeight)
          },
        }),
      toValue(options.showArrow) && arrowRef.value && arrow({ element: arrowRef.value }),
      closeOnInvisible && floatingHide({ strategy: 'escaped' }),
      closeOnInvisible && floatingHide({ strategy: 'referenceHidden' }),
    ]
  }

  async function updatePosition() {
    if (!wrapperRef.value || !triggerRef.value) {
      return
    }

    const seq = ++positionSeq

    syncWidth()

    const { x, y, placement, middlewareData } = await computePosition(
      getReferenceElement(),
      wrapperRef.value,
      {
        strategy: 'fixed',
        placement: toValue(options.position),
        middleware: getMiddleware(),
      },
    )

    if (seq !== positionSeq) {
      return
    }

    if (
      !isManual.value &&
      isVisible.value &&
      positionReady.value &&
      (middlewareData.hide?.referenceHidden || middlewareData.hide?.escaped)
    ) {
      void hide(true)
      return
    }

    syncStableHeight(middlewareData.size?.availableHeight)
    syncStableWidth(middlewareData.size?.availableWidth)

    const transform = toValue(options.sheet)
      ? ''
      : `translate(${roundByDPR(x)}px, ${roundByDPR(y)}px)`

    if (transform === wrapperTransform.value && placement === localPosition.value) {
      return
    }

    localPosition.value = placement
    wrapperTransform.value = transform

    if (middlewareData.arrow && arrowRef.value) {
      const { x: arrowX, y: arrowY } = middlewareData.arrow
      Object.assign(arrowRef.value.style, {
        left: arrowX != null ? `${Math.max(Math.ceil(arrowX), 5)}px` : '',
        top: arrowY != null ? `${Math.max(Math.ceil(arrowY), 5)}px` : '',
      })
    }
  }

  function startAutoUpdate() {
    if (!toValue(options.autoPosition) || !wrapperRef.value || !triggerRef.value) {
      return
    }

    cleanupAutoUpdate = autoUpdate(getReferenceElement(), wrapperRef.value, throttledUpdatePosition)
  }

  function disposeAutoUpdate() {
    if (cleanupAutoUpdate) {
      cleanupAutoUpdate()
      cleanupAutoUpdate = null
    }

    throttledUpdatePosition.cancel()
  }

  async function syncPosition() {
    disposeAutoUpdate()
    await nextTick()
    await updatePosition()
    startAutoUpdate()
  }

  // --- Lifecycle ---

  async function show(point?: PopoverPoint) {
    const wasRevealed = isRevealed.value

    if (point) {
      setPointerPosition(point, true)
    }

    if (toValue(options.disabled)) {
      return
    }

    cancelHide()
    destroyTimer.cancel()

    if (showTimer.pending) {
      return
    }

    if (wasRevealed && cleanupAutoUpdate) {
      if (point) {
        await updatePosition()
      }

      return
    }

    options.onBeforeShow?.()

    const shown = await showTimer.wait(toValue(options.showDelay) ?? 0)

    if (!shown) {
      return
    }

    const needReveal = !isVisible.value

    if (needReveal) {
      positionReady.value = false
      wrapperTransform.value = HIDDEN_TRANSFORM
      resetStableSize()
    }

    if (needReveal) {
      const seq = ++showSeq
      isRender.value = true
      const framesPromise = revealFrames.wait(2)
      await syncPosition()

      if (seq !== showSeq) {
        return
      }

      positionReady.value = true

      const ready = await framesPromise

      if (!ready || seq !== showSeq) {
        return
      }

      isVisible.value = true
      notifyVisibility(true)
    } else {
      const seq = ++showSeq
      isRender.value = true
      await syncPosition()

      if (seq !== showSeq) {
        return
      }

      positionReady.value = true
    }

    if (point && wasRevealed) {
      await updatePosition()
    }
  }

  async function hide(immediate = false) {
    if (hideTimer.pending) {
      if (!immediate) {
        return
      }

      cancelHide()
    }

    cancelShow()

    const hidden = await hideTimer.wait(immediate ? 0 : (toValue(options.hideDelay) ?? 0))

    if (!hidden) {
      return
    }

    disposeAutoUpdate()
    positionReady.value = false

    if (isVisible.value) {
      isVisible.value = false
      notifyVisibility(false)
    }

    destroyTimer.cancel()

    if (!isRender.value) {
      return
    }

    const destroyDelay = toValue(options.destroyDelay) ?? 0
    void destroyTimer.wait(destroyDelay).then((elapsed) => {
      if (elapsed && !isVisible.value) {
        isRender.value = false
      }
    })
  }

  function escape(ev: KeyboardEvent) {
    options.onEscape?.(ev)

    if (!isManual.value) {
      void hide()
    }
  }

  async function switchTrigger(trigger: HTMLElement) {
    cancelHide()

    if (trigger === activeTriggerRef.value) {
      return
    }

    setActiveTrigger(trigger)

    if (isVisible.value) {
      await syncPosition()
    }
  }

  function activateTrigger(trigger: HTMLElement, toggleSame = true) {
    if (!toValue(options.alignPoint)) {
      setPointerPosition(null, false)
    }

    const isSame = trigger === activeTriggerRef.value || !toValue(options.triggerSelector)

    if (isVisible.value && isSame && toggleSame) {
      void hide()
      return
    }

    if (isVisible.value) {
      void switchTrigger(trigger)
      return
    }

    setActiveTrigger(trigger)
    void show()
  }

  // --- Trigger & wrapper event handlers ---

  function onTriggerClick(ev: Event) {
    if (toValue(options.disabled) || isForeignTarget(ev.target)) {
      return
    }

    const trigger = resolveTriggerElement(ev.target)

    if (!trigger) {
      if (!isManual.value && toValue(options.closeOnOutsideClick) && isVisible.value) {
        void hide()
      }

      return
    }

    options.onTriggerClick?.(ev as PointerEvent)

    if (triggerMethods.value.includes('click')) {
      if (triggerMethods.value.includes('hover') && isVisible.value) {
        return
      }

      if (toValue(options.alignPoint) && !isVisible.value) {
        const pointer = ev as PointerEvent
        setPointerPosition({ x: pointer.clientX, y: pointer.clientY }, false)
      }

      activateTrigger(trigger, Boolean(toValue(options.toggleOnTrigger)))
    } else if (
      toValue(options.alignPoint) &&
      isVisible.value &&
      triggerMethods.value.includes('contextmenu') &&
      !triggerMethods.value.includes('hover')
    ) {
      void hide()
    }
  }

  function onTriggerPointerOver(ev: PointerEvent) {
    if (!hasTrigger('hover')) {
      return
    }

    const trigger = resolveTrigger(ev)

    if (!trigger) {
      return
    }

    if (toValue(options.alignPoint)) {
      setPointerPosition({ x: ev.clientX, y: ev.clientY }, false)
    }

    activateTrigger(trigger, false)
  }

  function onTriggerPointerOut(ev: PointerEvent) {
    if (!hasTrigger('hover')) {
      return
    }

    const next = ev.relatedTarget
    const isInside = next instanceof Node && (triggerRef.value?.contains(next) ?? false)

    if (!isInside) {
      if (
        triggerMethods.value.includes('focus') &&
        ((triggerRef.value?.contains(document.activeElement) ?? false) ||
          (wrapperRef.value?.contains(document.activeElement) ?? false))
      ) {
        return
      }

      cancelHide()
      void hide()
      return
    }

    if (
      !toValue(options.triggerSelector) ||
      !resolveTriggerElement(ev.target) ||
      resolveTriggerElement(next)
    ) {
      return
    }

    hideOnNextFrame()
  }

  function onTriggerPointerMove(ev: PointerEvent) {
    if (!hasTrigger('hover') || !toValue(options.alignPoint)) {
      return
    }

    setPointerPosition({ x: ev.clientX, y: ev.clientY }, false)

    if (isVisible.value) {
      throttledUpdatePosition()
    }
  }

  function onTriggerContextmenu(ev: PointerEvent) {
    if (!hasTrigger('contextmenu')) {
      return
    }

    const trigger = resolveTrigger(ev)

    if (!trigger) {
      return
    }

    ev.preventDefault()

    if (toValue(options.alignPoint)) {
      setActiveTrigger(trigger)
      setPointerPosition({ x: ev.clientX, y: ev.clientY }, false)

      if (isVisible.value) {
        throttledUpdatePosition()
      } else {
        void show()
      }

      return
    }

    activateTrigger(trigger)
  }

  function onTriggerFocusIn(ev: FocusEvent) {
    if (!hasTrigger('focus')) {
      return
    }

    const trigger = resolveTrigger(ev)

    if (trigger) {
      activateTrigger(trigger, false)
    }
  }

  function onTriggerFocusOut(ev: FocusEvent) {
    if (!hasTrigger('focus')) {
      return
    }

    const next = ev.relatedTarget

    if (
      next instanceof Node &&
      ((triggerRef.value?.contains(next) ?? false) || (wrapperRef.value?.contains(next) ?? false))
    ) {
      return
    }

    void hide()
  }

  function onWrapperKeydown(ev: KeyboardEvent) {
    if (toValue(options.disabled) || !isVisible.value) {
      return
    }

    options.onKeydown?.(ev)
  }

  function onWrapperPointerEnter() {
    if (toValue(options.disabled) || !toValue(options.interactive) || !isVisible.value) {
      return
    }

    void show()
  }

  function onWrapperPointerLeave() {
    if (toValue(options.disabled) || !triggerMethods.value.includes('hover')) {
      return
    }

    void hide()
  }

  // --- Trigger ARIA sync ---

  const ariaElements = new Map<HTMLElement, boolean>()

  function releaseAria(element: HTMLElement) {
    const ownsHaspopup = ariaElements.get(element) === true
    ariaElements.delete(element)

    element.removeAttribute('aria-expanded')
    element.removeAttribute('aria-describedby')

    if (ownsHaspopup) {
      element.removeAttribute('aria-haspopup')
    }
  }

  function syncTriggerAria() {
    const ariaTarget = toValue(options.ariaTarget)
    const triggers = ariaTarget
      ? [ariaTarget]
      : toValue(options.triggerSelector)
        ? getTriggerElements()
        : [triggerRef.value]
    const isTooltip = toValue(options.contentRole) === 'tooltip'

    for (const element of ariaElements.keys()) {
      if (!triggers.includes(element)) {
        releaseAria(element)
      }
    }

    for (const trigger of triggers) {
      if (!trigger) {
        continue
      }

      if (isTooltip) {
        ariaElements.set(trigger, ariaElements.get(trigger) === true)

        if (isVisible.value) {
          trigger.setAttribute('aria-describedby', contentId)
        } else {
          trigger.removeAttribute('aria-describedby')
        }

        continue
      }

      if (trigger.hasAttribute('aria-haspopup')) {
        ariaElements.set(trigger, ariaElements.get(trigger) === true)
      } else {
        trigger.setAttribute('aria-haspopup', 'dialog')
        ariaElements.set(trigger, true)
      }

      trigger.setAttribute(
        'aria-expanded',
        String(isVisible.value && (Boolean(ariaTarget) || trigger === activeTriggerRef.value)),
      )
    }
  }

  // --- Watchers & cleanup ---

  watch(
    () => toValue(options.modelValue),
    (visible) => {
      if (visible) {
        void show()
      } else if (visible === false && (isVisible.value || isRender.value || showTimer.pending)) {
        void hide(true)
      }
    },
  )

  watch(
    triggerRef,
    (element, previous) => {
      if (!element || element === previous || !isVisible.value) {
        return
      }

      void syncPosition()
    },
    { flush: 'post' },
  )

  watch(
    [isVisible, activeTriggerRef, triggerRef, () => toValue(options.ariaTarget)],
    syncTriggerAria,
    { flush: 'post' },
  )

  onMounted(() => {
    if (toValue(options.modelValue)) {
      void show()
    }
  })

  onBeforeUnmount(() => {
    cancelShow()
    cancelHide()
    destroyTimer.cancel()
    disposeAutoUpdate()

    for (const element of ariaElements.keys()) {
      releaseAria(element)
    }
  })

  return {
    contentId,
    isRender,
    isVisible,
    isRevealed,
    activeTriggerRef,
    activeTriggerIndex,
    localPosition,
    wrapperStyle,
    show,
    hide,
    escape,
    updatePosition,
    throttledUpdatePosition,
    onTriggerClick,
    onTriggerContextmenu,
    onTriggerFocusIn,
    onTriggerFocusOut,
    onTriggerPointerOver,
    onTriggerPointerOut,
    onTriggerPointerMove,
    onWrapperKeydown,
    onWrapperPointerEnter,
    onWrapperPointerLeave,
  }
}
