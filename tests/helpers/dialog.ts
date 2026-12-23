import { getOpenDialogs } from '../../src/composables/_internal/use-layer-stack'

interface PressEscapeOptions {
  /** Request the dialog's close even when the keystroke was handled — engines differ here. */
  forceCancel?: boolean
}

/** Press Escape the way a browser does: a layer consumes the keydown, otherwise the topmost open
 *  dialog receives the native close request. */
export function pressEscape(target: EventTarget = document, options: PressEscapeOptions = {}) {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })

  target.dispatchEvent(event)

  if (event.defaultPrevented && !options.forceCancel) {
    return event
  }

  getOpenDialogs()
    .at(-1)
    ?.dispatchEvent(new Event('cancel', { cancelable: true }))

  return event
}
