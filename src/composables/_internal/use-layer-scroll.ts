import type { MaybeRefOrGetter } from 'vue'
import { onScopeDispose, toValue, watch } from 'vue'
import { cachedOff, cachedOn, preventDefaultScroll } from '../../utils/event.js'
import { isServer } from '../../utils/is.js'
import { useLockScroll } from './use-lock-scroll.js'

const touchMoveOptions = { passive: false }

// The locked container is per layer, but the inert root and the touchmove guard are process-wide.
let pageLocks = 0
let addedPointerEventsNone = false

function lockPage() {
  if (pageLocks++) {
    return
  }

  const rootEl = document.documentElement

  addedPointerEventsNone = !rootEl.classList.contains('pointer-events-none')
  rootEl.classList.add('pointer-events-none')
  cachedOn(document, 'touchmove', preventDefaultScroll, touchMoveOptions)
}

function unlockPage() {
  if (--pageLocks > 0) {
    return
  }

  cachedOff(document, 'touchmove', preventDefaultScroll, touchMoveOptions)

  if (addedPointerEventsNone) {
    document.documentElement.classList.remove('pointer-events-none')
    addedPointerEventsNone = false
  }
}

interface LayerScrollOptions {
  visible: MaybeRefOrGetter<boolean>
  lockScroll?: MaybeRefOrGetter<boolean | undefined>
}

/** Locks the page behind a layer while it is visible. */
export function useLayerScroll(options: LayerScrollOptions) {
  const { lockScroll: lockElement, unlockScroll } = useLockScroll(() => document.body, {
    walkAncestors: true,
  })

  let isLocked = false

  function sync(shouldLock: boolean) {
    if (shouldLock === isLocked) {
      return
    }

    if (shouldLock) {
      lockElement()
      lockPage()
    } else {
      unlockScroll()
      unlockPage()
    }

    isLocked = shouldLock
  }

  watch(
    [() => Boolean(toValue(options.visible)), () => toValue(options.lockScroll) ?? true],
    ([visible, lockScroll]) => {
      if (isServer()) {
        return
      }

      sync(visible && lockScroll)
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    sync(false)
  })
}
