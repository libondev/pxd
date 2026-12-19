import type { MaybeRefOrGetter } from 'vue'
import { computed, onScopeDispose, shallowRef, toValue, watch } from 'vue'
import {
  cachedOff,
  cachedOn,
  isCompositionKeydown,
  preventDefaultScroll,
} from '../../utils/event.js'
import { isServer } from '../../utils/is.js'
import { useLockScroll } from './use-lock-scroll.js'

const touchMoveOptions = { passive: false }

interface OverlayManagerOptions {
  visible: MaybeRefOrGetter<boolean>
  /** Open dialog this layer sits in: a higher level handles Escape before a lower one. */
  level?: MaybeRefOrGetter<number | undefined>
  lockScrollOnVisible?: MaybeRefOrGetter<boolean | undefined>
  /** Return `false` to let the next overlay below handle the event. */
  onPressEscape?: (ev: KeyboardEvent) => boolean | void
  zIndex?: MaybeRefOrGetter<number | undefined>
  /** The native `<dialog>` this layer owns, when it renders one. */
  dialog?: MaybeRefOrGetter<HTMLDialogElement | undefined>
  /** Whether the owned dialog is currently open in the native top layer. */
  dialogOpen?: MaybeRefOrGetter<boolean | undefined>
}

interface OverlayManagerEntry {
  id: symbol
  level: OverlayManagerOptions['level']
  onPressEscape: OverlayManagerOptions['onPressEscape']
  zIndex: OverlayManagerOptions['zIndex']
  visible: MaybeRefOrGetter<boolean>
  dialog?: MaybeRefOrGetter<HTMLDialogElement | undefined>
  dialogOpen?: MaybeRefOrGetter<boolean | undefined>
}

let isKeydownListening = false
let rootInteractionLocks = 0
let addedPointerEventsNone = false
const overlayStack = shallowRef<OverlayManagerEntry[]>([])

const topLayerTarget = computed<HTMLElement | string>(() => {
  const stack = overlayStack.value

  for (let i = stack.length - 1; i >= 0; i--) {
    const entry = stack[i]!
    const dialog = entry.dialog ? toValue(entry.dialog) : undefined

    if (dialog && toValue(entry.dialogOpen)) {
      return dialog
    }
  }

  return 'body'
})

/** Where a layer has to render to sit above the dialogs: the last one opened, or `body`. */
export function useTopLayerTarget() {
  return topLayerTarget
}

function openDialogs() {
  return overlayStack.value.flatMap((entry) => {
    const dialog = entry.dialog ? toValue(entry.dialog) : undefined

    return dialog && toValue(entry.dialogOpen) ? [dialog] : []
  })
}

/** Position of an open dialog in the top-layer stack; `-1` when it is not open. */
function getDialogLevel(dialog?: Element | null) {
  return dialog ? openDialogs().indexOf(dialog as HTMLDialogElement) : -1
}

/**
 * Level of a layer teleported into `target`: half a step above the dialog that owns it, so a
 * popover inside a dialog closes before the dialog, while a dialog opened later still wins.
 */
export function getNestedLevel(target?: Element | string | null) {
  const element = typeof target === 'string' ? document.querySelector(target) : target
  const dialog = element?.closest('dialog')

  if (!dialog) {
    return -1
  }

  const index = getDialogLevel(dialog)

  return index === -1 ? -1 : index + 0.5
}

function getEntryLevel(entry: OverlayManagerEntry) {
  const level = entry.level
    ? toValue(entry.level)
    : entry.dialog
      ? getDialogLevel(toValue(entry.dialog))
      : undefined
  const value = Number(level)

  return Number.isFinite(value) ? value : -1
}

function getEntryZIndex(entry: OverlayManagerEntry) {
  const value = Number(toValue(entry.zIndex))

  return Number.isFinite(value) ? value : 0
}

function getOverlaysFromTop() {
  return overlayStack.value
    .map((entry, index) => ({
      entry,
      index,
      level: getEntryLevel(entry),
      zIndex: getEntryZIndex(entry),
    }))
    .sort((a, b) => b.level - a.level || b.zIndex - a.zIndex || b.index - a.index)
    .map(({ entry }) => entry)
}

// The locked container is per overlay, but the inert root and the touchmove guard are process-wide.
function lockRootInteraction() {
  if (rootInteractionLocks++) {
    return
  }

  const rootEl = document.documentElement

  addedPointerEventsNone = !rootEl.classList.contains('pointer-events-none')
  rootEl.classList.add('pointer-events-none')
  cachedOn(document, 'touchmove', preventDefaultScroll, touchMoveOptions)
}

function unlockRootInteraction() {
  if (--rootInteractionLocks > 0) {
    return
  }

  cachedOff(document, 'touchmove', preventDefaultScroll, touchMoveOptions)

  if (addedPointerEventsNone) {
    document.documentElement.classList.remove('pointer-events-none')
    addedPointerEventsNone = false
  }
}

function onEscapeKeydown(ev: KeyboardEvent) {
  if (!overlayStack.value.length || ev.defaultPrevented || ev.repeat || isCompositionKeydown(ev)) {
    return
  }

  const { ctrlKey, metaKey, altKey, shiftKey, key } = ev

  if (ctrlKey || metaKey || altKey || shiftKey || key !== 'Escape') {
    return
  }

  for (const entry of getOverlaysFromTop()) {
    if (!toValue(entry.visible)) {
      continue
    }

    if (entry.onPressEscape?.(ev) !== false) {
      ev.preventDefault()

      return
    }
  }
}

function ensureKeydownListener() {
  if (isKeydownListening) {
    return
  }

  cachedOn(document, 'keydown', onEscapeKeydown)
  isKeydownListening = true
}

function removeKeydownListener() {
  if (!isKeydownListening || overlayStack.value.length > 0) {
    return
  }

  cachedOff(document, 'keydown', onEscapeKeydown)
  isKeydownListening = false
}

/** Joins the shared overlay stack while visible: Escape routing, z-order and the scroll lock. */
export function useOverlayManager(options: OverlayManagerOptions) {
  const { lockScrollOnVisible, onPressEscape, zIndex, dialog, dialogOpen } = options
  const { lockScroll, unlockScroll } = useLockScroll(() => document.body, { walkAncestors: true })

  let isLockedScroll = false
  const overlayId = Symbol('pxd-overlay-id')

  function syncScrollLock(shouldLock: boolean) {
    if (shouldLock && !isLockedScroll) {
      lockScroll()
      lockRootInteraction()
      isLockedScroll = true
      return
    }

    if (!shouldLock && isLockedScroll) {
      unlockScroll()
      unlockRootInteraction()
      isLockedScroll = false
    }
  }

  function registerOverlay() {
    if (overlayStack.value.some((item) => item.id === overlayId)) {
      return
    }

    overlayStack.value = [
      ...overlayStack.value,
      {
        id: overlayId,
        level: options.level,
        onPressEscape,
        zIndex,
        visible: options.visible,
        dialog,
        dialogOpen,
      },
    ]
    ensureKeydownListener()
  }

  function unregisterOverlay() {
    const next = overlayStack.value.filter((item) => item.id !== overlayId)

    if (next.length !== overlayStack.value.length) {
      overlayStack.value = next
    }

    syncScrollLock(false)
    removeKeydownListener()
  }

  watch(
    [() => toValue(options.visible), () => toValue(dialogOpen)],
    ([visible, open]) => {
      if (isServer()) {
        return
      }

      if (visible || open) {
        registerOverlay()
      } else {
        unregisterOverlay()
      }
    },
    { immediate: true },
  )

  watch(
    [() => toValue(options.visible), () => toValue(lockScrollOnVisible) ?? true],
    ([visible, shouldLock]) => {
      if (isServer()) {
        return
      }

      syncScrollLock(visible && shouldLock)
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    unregisterOverlay()
  })
}
