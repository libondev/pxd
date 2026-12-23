import type { MaybeRefOrGetter } from 'vue'
import { computed, shallowRef, toValue } from 'vue'
import { LAYER_Z_INDEX_BASE } from '../../constants/layer.js'
import { cachedOff, cachedOn, isCompositionKeydown } from '../../utils/event.js'

const DIALOG_LAYER_HOST_SELECTOR = '[data-dialog-layer-host]'

interface PortalLayerEntry {
  id: symbol
  kind: 'portal'
  /** Where the panel is teleported: a dialog's layer host, or `body`. */
  target?: MaybeRefOrGetter<Element | string | null | undefined>
  zIndex?: MaybeRefOrGetter<number | undefined>
  /** The topmost open layer always owns Escape, whether or not it closes. */
  onPressEscape?: (ev: KeyboardEvent) => void
}

interface DialogLayerEntry {
  id: symbol
  kind: 'dialog'
  dialog: HTMLDialogElement
}

export type LayerEntry = PortalLayerEntry | DialogLayerEntry

const layers = shallowRef<LayerEntry[]>([])

/** Whether the current keystroke's Escape was consumed by a portal layer; the dialog's native
 *  `cancel` for that same keystroke must not close it again. */
let isEscapeHandled = false
let isEscapeListening = false

function getDialogHost(dialog: Element) {
  return dialog.querySelector<HTMLElement>(DIALOG_LAYER_HOST_SELECTOR)
}

/** The open dialogs in the order they entered the top layer. */
export function getOpenDialogs() {
  return layers.value.flatMap((entry) => (entry.kind === 'dialog' ? [entry.dialog] : []))
}

function portalLayers() {
  return layers.value.filter((entry): entry is PortalLayerEntry => entry.kind === 'portal')
}

function getPortalHostDialog(entry: PortalLayerEntry) {
  const target = toValue(entry.target)
  const element = typeof target === 'string' ? document.querySelector(target) : target

  return element?.closest('dialog') ?? null
}

function toLayerZIndex(value: unknown) {
  const number = Number(value)

  return Number.isFinite(number) ? number : 0
}

/** Paint order for a layer opened without an explicit `z-index`: above every open layer. */
export function allocateLayerZIndex() {
  const top = layers.value.reduce((max, entry) => {
    if (entry.kind !== 'portal') {
      return max
    }

    return Math.max(max, toLayerZIndex(toValue(entry.zIndex)))
  }, LAYER_Z_INDEX_BASE)

  return top + 1
}

/** Portal layers from the top: deeper dialog host first, then z-index, then open order. */
function getPortalsFromTop(dialogs: HTMLDialogElement[]) {
  return portalLayers()
    .map((entry, index) => {
      const hostDialog = getPortalHostDialog(entry)

      return {
        entry,
        index,
        depth: hostDialog ? dialogs.indexOf(hostDialog) : -1,
        zIndex: toLayerZIndex(toValue(entry.zIndex)),
      }
    })
    .sort((a, b) => b.depth - a.depth || b.zIndex - a.zIndex || b.index - a.index)
}

function onEscapeKeydown(ev: KeyboardEvent) {
  if (ev.defaultPrevented || ev.repeat || isCompositionKeydown(ev)) {
    return
  }

  const { ctrlKey, metaKey, altKey, shiftKey, key } = ev

  if (ctrlKey || metaKey || altKey || shiftKey || key !== 'Escape') {
    return
  }

  isEscapeHandled = false

  const dialogs = getOpenDialogs()
  const top = getPortalsFromTop(dialogs)[0]

  if (!top) {
    return
  }

  // A portal below a dialog that opened after its host leaves the press to that dialog's
  // native `cancel`.
  if (top.depth < dialogs.length - 1) {
    return
  }

  // An overlay that keeps Escape disabled still swallows the press; otherwise it would close
  // the dialog underneath while staying open itself.
  top.entry.onPressEscape?.(ev)
  ev.preventDefault()
  isEscapeHandled = true
}

function onEscapeKeyup(ev: KeyboardEvent) {
  if (ev.key === 'Escape') {
    isEscapeHandled = false
  }
}

function syncEscapeListener() {
  const shouldListen = layers.value.length > 0

  if (shouldListen === isEscapeListening) {
    return
  }

  isEscapeListening = shouldListen

  if (shouldListen) {
    cachedOn(document, 'keydown', onEscapeKeydown)
    cachedOn(document, 'keyup', onEscapeKeyup)

    return
  }

  cachedOff(document, 'keydown', onEscapeKeydown)
  cachedOff(document, 'keyup', onEscapeKeyup)
  isEscapeHandled = false
}

export function registerLayer(entry: LayerEntry) {
  layers.value = [...layers.value, entry]
  syncEscapeListener()
}

export function unregisterLayer(id: symbol) {
  const next = layers.value.filter((entry) => entry.id !== id)

  if (next.length === layers.value.length) {
    return
  }

  layers.value = next
  syncEscapeListener()
}

/** Whether a portal layer consumed the Escape of the keystroke that produced this `cancel`:
 *  not every engine checks the keydown's `defaultPrevented` before requesting a dialog close. */
export function consumeEscapeHandledByPortal(): boolean {
  const handled = isEscapeHandled

  isEscapeHandled = false

  return handled
}

const topLayerTarget = computed<HTMLElement | string>(() => {
  const dialog = getOpenDialogs().at(-1)

  return (dialog && getDialogHost(dialog)) ?? 'body'
})

/** Where a page-level layer renders to paint above the dialogs: the last open one's host, or `body`. */
export function useTopLayerTarget() {
  return topLayerTarget
}

/** Teleport target of a layer anchored at `anchor`: its dialog's host, the dialog itself when it
 *  has none, or `body` outside a dialog. */
export function getLayerTarget(anchor: Element | null | undefined): HTMLElement | string {
  const dialog = anchor?.closest<HTMLDialogElement>('dialog[open]')

  if (!dialog) {
    return 'body'
  }

  return getDialogHost(dialog) ?? dialog
}
