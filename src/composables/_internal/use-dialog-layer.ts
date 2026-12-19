import type { ComponentBeforeAction } from '../../types/shared/props'
import type { ComponentPublicInstance, MaybeRefOrGetter } from 'vue'
import { onScopeDispose, shallowRef, toValue, watch } from 'vue'
import { runBeforeAction } from '../../utils/_internal/before-action.js'
import { isTruthyProp } from '../../utils/format.js'
import { useFocusScope } from './use-focus-scope.js'
import { useOverlayManager } from './use-overlay-manager.js'
import { getDialogLevel, pushTopLayer, removeTopLayer } from './use-top-layer.js'

/** The ways a dialog closes on its own, each with its own word. */
export type OverlayCloseReason = 'escape-key' | 'outside-press' | 'close-press' | 'swipe'

interface DialogLayerOptions {
  visible: MaybeRefOrGetter<boolean>
  loading?: MaybeRefOrGetter<boolean | undefined>
  initialFocus?: MaybeRefOrGetter<string | boolean | undefined>
  beforeClose?: ComponentBeforeAction<[OverlayCloseReason]>
  closeOnPressEscape?: MaybeRefOrGetter<boolean | undefined>
  closeOnOutsideClick?: MaybeRefOrGetter<boolean | undefined>
  onClose: (reason: OverlayCloseReason, event?: Event) => boolean | void
  onOutsidePress?: (ev: PointerEvent) => void
  /** The bound visibility flipped; `onShow`/`onHide` run after it. */
  onVisibleChange?: (visible: boolean) => void
  onShow?: () => void
  onHide?: () => void
}

/** Header and footer chrome shared by dialog components. */
export function dialogSectionClasses(defaultHeaderStyle?: boolean, defaultFooterStyle?: boolean) {
  return {
    headerClass: defaultHeaderStyle
      ? 'border-b bg-background-200 dark:bg-background-100'
      : '-mbe-5',
    footerClass: defaultFooterStyle
      ? 'border-t bg-background-200 dark:bg-background-100'
      : '-mbs-3',
  }
}

/** Owns the `<dialog>` a modal-like component renders: top-layer lifecycle, focus and dismissal. */
export function useDialogLayer(options: DialogLayerOptions) {
  const dialogRef = shallowRef<HTMLDialogElement>()
  const isClosing = shallowRef(false)

  let pendingClose: Promise<boolean> | null = null

  function setDialogRef(element: Element | ComponentPublicInstance | null) {
    dialogRef.value = (element as HTMLDialogElement | null) ?? undefined
  }

  function finishClose(reason: OverlayCloseReason, event?: Event): boolean {
    const closed = event === undefined ? options.onClose(reason) : options.onClose(reason, event)

    return closed !== false
  }

  function closeIfAllowed(reason: OverlayCloseReason, event?: Event): boolean | Promise<boolean> {
    if (isTruthyProp(toValue(options.loading))) {
      return false
    }

    if (pendingClose) {
      return pendingClose
    }

    if (typeof options.beforeClose === 'function') {
      const result = runBeforeAction(options.beforeClose, reason)

      if (typeof result !== 'boolean') {
        const promise = result
          .then((allowed) => (allowed ? finishClose(reason, event) : false))
          .catch(() => false)
          .finally(() => {
            if (pendingClose === promise) {
              pendingClose = null
            }
          })

        pendingClose = promise
        return promise
      }

      if (!result) {
        return false
      }
    }

    return finishClose(reason, event)
  }

  useOverlayManager({
    visible: options.visible,
    level: () => getDialogLevel(dialogRef.value),
    onPressEscape: (ev) => {
      // The dialog owns Escape: swallowing the default keeps the native `cancel` from closing it a
      // second time, underneath the leave transition.
      ev.preventDefault()

      if (!toValue(options.closeOnPressEscape)) {
        // Consume it: an overlay stacked underneath must not close out of sight.
        return true
      }

      void closeIfAllowed('escape-key')

      return true
    },
  })

  // Native `<dialog>` already restores focus on `close()`, so the scope only owns initial focus
  // and Tab/Shift+Tab trapping while visible.
  useFocusScope(dialogRef, {
    enabled: () => Boolean(toValue(options.visible)),
    trap: true,
    initialFocus: options.initialFocus,
    returnFocus: false,
  })

  function showDialog() {
    const dialog = dialogRef.value

    if (!dialog || dialog.open) {
      return
    }

    dialog.showModal()
    // Anything that has to paint above the dialog (toasts) must live inside it: the top layer
    // paints above every `z-index` on the page.
    pushTopLayer(dialog)
  }

  function closeDialog() {
    const dialog = dialogRef.value

    if (dialog?.open) {
      dialog.close()
    }
  }

  function onCancel(ev: Event) {
    // Back gestures and other native close requests take the same guarded path as Escape.
    ev.preventDefault()

    if (toValue(options.closeOnPressEscape)) {
      void closeIfAllowed('escape-key', ev)
    }
  }

  function onNativeClose() {
    // The native event also fires for our own `close()`, and it is the only place that knows the
    // element left the top layer, so the stack has to be updated here rather than after the leave.
    const dialog = dialogRef.value

    // Our own `close()` runs after the leave transition, once the bound value is already false.
    if (!toValue(options.visible)) {
      if (dialog) {
        removeTopLayer(dialog)
      }

      return
    }

    // A programmatic `dialog.close()` has no cancelable event. If the close is rejected, the only
    // way back is to open the dialog again; the paths that do expose an event are intercepted
    // before they get here.
    const settle = (allowed: boolean) => {
      if (!allowed) {
        if (toValue(options.visible)) {
          showDialog()
        }

        return
      }

      if (dialog) {
        removeTopLayer(dialog)
      }
    }

    const result = closeIfAllowed('close-press')

    if (typeof result === 'boolean') {
      settle(result)
      return
    }

    void result.then(settle)
  }

  function onDialogSubmit(ev: SubmitEvent) {
    const form = ev.target

    if (ev.defaultPrevented || !(form instanceof HTMLFormElement)) {
      return
    }

    const method = (
      ev.submitter?.getAttribute('formmethod') ??
      form.getAttribute('method') ??
      ''
    ).toLowerCase()

    if (method !== 'dialog') {
      return
    }

    // The submit is cancelable, so the dialog can stay open instead of closing under the leave
    // transition and, when the close is refused, leaving the bound value behind.
    ev.preventDefault()
    void closeIfAllowed('close-press', ev)
  }

  function onDialogPointerDown(ev: PointerEvent) {
    // Only the primary button on the backdrop counts; a right or middle press is not a dismissal.
    if (ev.button !== 0 || ev.isPrimary === false) {
      return
    }

    // The dialog box is the empty area around the panel, so a press landing on it is a backdrop press.
    if (ev.target !== dialogRef.value) {
      return
    }

    options.onOutsidePress?.(ev)

    if (toValue(options.closeOnOutsideClick)) {
      void closeIfAllowed('outside-press', ev)
    }
  }

  function onAfterLeave() {
    isClosing.value = false
    closeDialog()
  }

  watch(
    [dialogRef, () => Boolean(toValue(options.visible))],
    ([dialog, visible], previous) => {
      if (visible) {
        isClosing.value = false

        if (dialog) {
          showDialog()
        }

        return
      }

      if (previous?.[1]) {
        isClosing.value = true
      }
    },
    { immediate: true },
  )

  watch(
    () => toValue(options.visible),
    (visible) => {
      options.onVisibleChange?.(visible)

      if (visible) {
        options.onShow?.()
      } else {
        options.onHide?.()
      }
    },
  )

  onScopeDispose(() => {
    const dialog = dialogRef.value

    if (dialog) {
      removeTopLayer(dialog)
    }
  })

  return {
    dialogRef,
    setDialogRef,
    isClosing,
    closeIfAllowed,
    onCancel,
    onNativeClose,
    onDialogPointerDown,
    onDialogSubmit,
    onAfterLeave,
  }
}
