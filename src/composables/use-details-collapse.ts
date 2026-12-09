import type { MaybeElementRef } from '../types/shared/utils'
import type { MaybeRefOrGetter, ShallowRef } from 'vue'
import { nextTick, onScopeDispose, shallowRef, toValue, watch } from 'vue'
import { getTransitionDuration } from '../utils/dom.js'

export interface UseDetailsCollapseReturn {
  isOpen: ShallowRef<boolean>
  detailsOpen: ShallowRef<boolean>
  onToggleClick: () => void
  onDetailsToggle: (ev: Event) => void
}

export function useDetailsCollapse(
  content: MaybeElementRef<HTMLElement>,
  open: MaybeRefOrGetter<boolean>,
): UseDetailsCollapseReturn {
  const isOpen = shallowRef(toValue(open))
  const detailsOpen = shallowRef(isOpen.value)

  let pendingEnter = false
  let stopWait: (() => void) | undefined

  function clearWait() {
    pendingEnter = false
    stopWait?.()
    stopWait = undefined
  }

  function waitForLeaveEnd() {
    clearWait()

    const el = toValue(content)
    const ms = el ? getTransitionDuration(el) : 0

    if (!el || !ms) {
      detailsOpen.value = false
      return
    }

    const finish = () => {
      clearWait()
      detailsOpen.value = false
    }
    const onTransitionEnd = (ev: TransitionEvent) => {
      if (ev.target === el && ev.propertyName === 'grid-template-rows') {
        finish()
      }
    }

    el.addEventListener('transitionend', onTransitionEnd)
    const timer = window.setTimeout(finish, ms + 50)
    stopWait = () => {
      el.removeEventListener('transitionend', onTransitionEnd)
      window.clearTimeout(timer)
    }
  }

  function enter() {
    if (isOpen.value || pendingEnter) {
      return
    }

    clearWait()

    if (detailsOpen.value) {
      isOpen.value = true
      return
    }

    pendingEnter = true
    detailsOpen.value = true

    // Closed <details> renders no content; commit `open` at 0fr before flipping the row.
    void nextTick(() => {
      if (!pendingEnter) {
        return
      }

      pendingEnter = false
      toValue(content)?.getBoundingClientRect()

      isOpen.value = true
    })
  }

  function setOpen(value: boolean) {
    if (value) {
      enter()
      return
    }

    if (pendingEnter) {
      pendingEnter = false
      detailsOpen.value = false
    }

    isOpen.value = false
  }

  function onToggleClick() {
    setOpen(!isOpen.value)
  }

  function onDetailsToggle(ev: Event) {
    if (!(ev.currentTarget as HTMLDetailsElement).open) {
      return
    }

    clearWait()
    detailsOpen.value = true
    isOpen.value = true
  }

  watch(() => toValue(open), setOpen)

  watch(
    isOpen,
    (value) => {
      if (value) {
        detailsOpen.value = true
      } else {
        waitForLeaveEnd()
      }
    },
    { flush: 'post' },
  )

  onScopeDispose(clearWait)

  return { isOpen, detailsOpen, onToggleClick, onDetailsToggle }
}
