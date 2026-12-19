import type { MaybeElementRef } from '../../types/shared/utils'
import type { MaybeRefOrGetter } from 'vue'
import { toValue, watch } from 'vue'
import { getTransitionDuration } from '../../utils/dom.js'
import { useDelayDestroy } from '../use-delay-destroy.js'
import { useDetailsCollapse } from '../use-details-collapse.js'

// The content outlives the leave transition by this margin, so it stays rendered while the
// grid row collapses.
const LEAVE_GRACE = 3000

export function useDetailsReveal(
  content: MaybeElementRef<HTMLElement>,
  expand: MaybeRefOrGetter<boolean>,
) {
  const { isOpen, detailsOpen, onToggleClick, onDetailsToggle } = useDetailsCollapse(
    content,
    expand,
  )

  const { render, show, hide } = useDelayDestroy(isOpen, {
    delay: () => getTransitionDuration(toValue(content)) + LEAVE_GRACE,
  })

  watch(isOpen, (value) => {
    void (value ? show() : hide())
  })

  return { isOpen, detailsOpen, onToggleClick, onDetailsToggle, render }
}
