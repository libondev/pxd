import type { MaybeElementRef } from '../../types/shared/utils'
import type { MaybeRefOrGetter } from 'vue'
import { onScopeDispose, toValue, watch } from 'vue'
import { FOCUSABLE_SELECTOR } from '../../constants/focus.js'
import { cachedOff, cachedOn } from '../../utils/event.js'
import { isTruthyProp } from '../../utils/format.js'
import { isServer } from '../../utils/is.js'
import { getOpenDialogs } from './use-layer-stack.js'

export interface FocusScopeOptions {
  /** Whether the scope is active. Defaults to `true`. */
  enabled?: MaybeRefOrGetter<boolean>
  /** Keep Tab/Shift+Tab cycling inside the container while active. Defaults to `false`. */
  trap?: MaybeRefOrGetter<boolean>
  /** Move focus into the container on activation (`true` = first focusable, string = selector). */
  initialFocus?: MaybeRefOrGetter<string | boolean | undefined>
  /** Restore focus when deactivating. Defaults to `true`. */
  returnFocus?: MaybeRefOrGetter<boolean>
  /** Explicit return target (e.g. captured trigger or pre-open activeElement). */
  returnTarget?: MaybeRefOrGetter<HTMLElement | null | undefined>
}

interface FocusScopeEntry {
  id: symbol
  getContainer: () => HTMLElement | null | undefined
}

const focusScopeStack: FocusScopeEntry[] = []

function isElementVisible(element: HTMLElement): boolean {
  const view = element as HTMLElement & { checkVisibility?: () => boolean }

  if (typeof view.checkVisibility === 'function') {
    return view.checkVisibility()
  }

  const style = getComputedStyle(element)

  return style.display !== 'none' && style.visibility !== 'hidden'
}

function canReceiveFocus(element: HTMLElement | null | undefined): element is HTMLElement {
  if (!element || !element.isConnected) {
    return false
  }

  if (element === document.body || element === document.documentElement) {
    return element.hasAttribute('tabindex')
  }

  if (element.closest('[inert]')) {
    return false
  }

  if ((element as HTMLButtonElement).disabled) {
    return false
  }

  return element.matches(FOCUSABLE_SELECTOR) || element.tabIndex >= 0
}

/** The one rule for what a person can tab to: reachable, enabled, not inert, and visible. */
function isFocusable(element: HTMLElement): boolean {
  return canReceiveFocus(element) && isElementVisible(element)
}

/** First focusable in `root` matching `initialFocus`, else `root` itself; `null` when focus is not requested. */
export function resolveFocusTarget(
  root: HTMLElement,
  initialFocus: string | boolean | undefined,
): HTMLElement | null {
  if (!isTruthyProp(initialFocus)) {
    return null
  }

  const selector =
    typeof initialFocus === 'string' && initialFocus ? initialFocus : FOCUSABLE_SELECTOR
  const matched = [...root.querySelectorAll<HTMLElement>(selector)].find(isFocusable)

  return matched ?? root
}

function getTabbableElements(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(isFocusable)
}

function findFocusableTarget(element: HTMLElement | null | undefined): HTMLElement | null {
  if (!element) {
    return null
  }

  if (isFocusable(element)) {
    return element
  }

  const descendants = element.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)

  for (const descendant of descendants) {
    if (isFocusable(descendant)) {
      return descendant
    }
  }

  return null
}

function focusElement(element: HTMLElement) {
  element.focus({ preventScroll: true })
}

function isTopTrap(id: symbol): boolean {
  return focusScopeStack.at(-1)?.id === id
}

function pushTrap(entry: FocusScopeEntry) {
  removeTrap(entry.id)
  focusScopeStack.push(entry)
}

function removeTrap(id: symbol) {
  const index = focusScopeStack.findIndex((entry) => entry.id === id)

  if (index !== -1) {
    focusScopeStack.splice(index, 1)
  }
}

/**
 * Manages focus lifecycle for a floating container without an external focus-trap library:
 * - Captures a valid pre-open return target (never inside the container itself, never bare `body`).
 * - Optionally focuses an initial element on activation.
 * - Optionally traps Tab / Shift+Tab on the top-most active scope in a shared stack.
 * - Synchronously releases focus BEFORE the closing render marks the container `inert`:
 *   returns to a valid external target if requested, and ALWAYS blurs any descendant that still
 *   holds focus so the closing container never hides a focused element from assistive tech.
 */
export function useFocusScope(
  container: MaybeElementRef<HTMLElement>,
  options: FocusScopeOptions = {},
) {
  const scopeId = Symbol('pxd-focus-scope')

  let active = false
  let activeRoot: HTMLElement | null = null
  let trapping = false
  let suppressNextReturn = false
  let savedReturnTarget: HTMLElement | null = null

  function getContainer(): HTMLElement | null {
    return toValue(container) ?? null
  }

  function resolveInitialTarget(root: HTMLElement): HTMLElement | null {
    return resolveFocusTarget(root, toValue(options.initialFocus))
  }

  function resolveReturnTarget(root: HTMLElement | null): HTMLElement | null {
    const explicit = toValue(options.returnTarget)
    const candidates = [savedReturnTarget, explicit]

    for (const candidate of candidates) {
      if (!candidate || root?.contains(candidate)) {
        continue
      }

      const focusable = findFocusableTarget(candidate)

      if (focusable && !root?.contains(focusable)) {
        return focusable
      }
    }

    return null
  }

  function onKeydown(ev: KeyboardEvent) {
    if (
      ev.key !== 'Tab' ||
      ev.altKey ||
      ev.ctrlKey ||
      ev.metaKey ||
      ev.defaultPrevented ||
      !isTopTrap(scopeId)
    ) {
      return
    }

    const root = getContainer()

    if (!root) {
      return
    }

    const topDialog = getOpenDialogs().at(-1)

    // A dialog opened above the scope owns Tab through native modal containment; a trap left
    // behind on a page-level or lower-dialog popover must stand down.
    if (topDialog && root.closest('dialog') !== topDialog) {
      return
    }

    const tabbables = getTabbableElements(root)

    if (tabbables.length === 0) {
      ev.preventDefault()
      focusElement(root)
      return
    }

    const first = tabbables[0]!
    const last = tabbables.at(-1)!
    const current = document.activeElement as HTMLElement | null

    if (!current || !root.contains(current)) {
      ev.preventDefault()
      focusElement(ev.shiftKey ? last : first)
      return
    }

    if (ev.shiftKey) {
      if (current === first || current === root) {
        ev.preventDefault()
        focusElement(last)
      }

      return
    }

    if (current === last) {
      ev.preventDefault()
      focusElement(first)
    }
  }

  function bindTrap() {
    if (trapping || isServer()) {
      return
    }

    trapping = true
    pushTrap({ id: scopeId, getContainer })
    cachedOn(document, 'keydown', onKeydown, { capture: true })
  }

  function unbindTrap() {
    if (!trapping) {
      return
    }

    trapping = false
    removeTrap(scopeId)
    cachedOff(document, 'keydown', onKeydown, { capture: true })
  }

  function captureReturnTarget(root: HTMLElement | null) {
    if (isServer()) {
      return
    }

    const current = document.activeElement

    if (current instanceof HTMLElement && !root?.contains(current) && canReceiveFocus(current)) {
      savedReturnTarget = current
      return
    }

    savedReturnTarget = null
  }

  function activate(root: HTMLElement) {
    if (isServer() || active) {
      return
    }

    active = true
    activeRoot = root
    suppressNextReturn = false

    if (!savedReturnTarget) {
      captureReturnTarget(root)
    }

    if (toValue(options.trap)) {
      bindTrap()
    }

    const initialTarget = resolveInitialTarget(root)

    if (initialTarget) {
      focusElement(initialTarget)
    }
  }

  function deactivate() {
    if (isServer()) {
      return
    }

    const root = getContainer() ?? activeRoot
    const wasActive = active
    const shouldReturn = !suppressNextReturn && (toValue(options.returnFocus) ?? true)

    active = false
    activeRoot = null
    suppressNextReturn = false
    unbindTrap()

    const current = document.activeElement
    const focusInside = current instanceof HTMLElement && (root?.contains(current) ?? false)

    if (wasActive && focusInside && shouldReturn) {
      const target = resolveReturnTarget(root)

      if (target) {
        focusElement(target)
      }
    }

    // Guarantee focus never remains inside a container about to become `inert`.
    const after = document.activeElement

    if (after instanceof HTMLElement && root?.contains(after)) {
      after.blur()
    }

    savedReturnTarget = null
  }

  const isEnabled = () => toValue(options.enabled) ?? true

  // Capture what was focused before any consumer `watch(visible)` moves focus into the panel,
  // and release focus synchronously BEFORE the closing render marks the panel `inert`.
  const unwatchPre = watch(
    isEnabled,
    (enabled) => {
      if (enabled) {
        if (!savedReturnTarget) {
          captureReturnTarget(getContainer())
        }

        return
      }

      deactivate()
    },
    { flush: 'pre' },
  )

  const unwatchPost = watch(
    [isEnabled, getContainer],
    ([enabled, root]) => {
      if (!enabled || !root) {
        return
      }

      if (active) {
        if (root !== activeRoot) {
          deactivate()
          activate(root)
        }

        return
      }

      activate(root)
    },
    { flush: 'post', immediate: true },
  )

  const unwatchTrap = watch(
    () => Boolean(toValue(options.trap)),
    (shouldTrap) => {
      if (!active) {
        return
      }

      if (shouldTrap) {
        bindTrap()
      } else {
        unbindTrap()
      }
    },
  )

  function stop() {
    unwatchPre()
    unwatchPost()
    unwatchTrap()
    deactivate()
  }

  onScopeDispose(stop)

  return {
    captureReturnTarget: () => captureReturnTarget(getContainer()),
    suppressReturnFocus: () => {
      suppressNextReturn = true
    },
    stop,
  }
}
