import { onScopeDispose } from 'vue'
import { cachedOn, off, once, throttleByRaf } from '../../utils/event.js'

interface TrackDragOptions<Context> {
  disabled: () => boolean
  dragging: () => boolean
  onStart: (event: PointerEvent, context: Context | undefined) => void
  onMove: (clientX: number) => void
  onEnd: (event: PointerEvent) => void
  onStop: () => void
}

/**
 * Pointer drag along a slider track: moves are applied at most once per frame, while the
 * release still applies the final position synchronously before settling.
 */
export function useTrackDrag<Context = undefined>(options: TrackDragOptions<Context>) {
  let lastClientX: number | null = null
  let stopMoveListener: (() => void) | null = null

  const scheduleMove = throttleByRaf(() => {
    if (lastClientX !== null) {
      options.onMove(lastClientX)
    }
  })

  function handleMove(event: PointerEvent) {
    if (!options.dragging() || options.disabled()) {
      return
    }

    event.preventDefault()
    lastClientX = event.clientX
    scheduleMove()
  }

  function stop() {
    lastClientX = null
    scheduleMove.cancel()
    stopMoveListener?.()
    stopMoveListener = null
    off(document, 'pointerup', end)
    off(document, 'pointercancel', cancel)
  }

  function end(event: PointerEvent) {
    stop()
    options.onMove(event.clientX)
    options.onEnd(event)
    options.onStop()
  }

  function cancel() {
    stop()
    options.onStop()
  }

  function start(event: PointerEvent, context?: Context) {
    if (options.disabled() || options.dragging()) {
      return
    }

    options.onStart(event, context)
    lastClientX = event.clientX
    once(document, 'pointerup', end)
    once(document, 'pointercancel', cancel)
    stopMoveListener = cachedOn(document, 'pointermove', handleMove, { passive: false })
  }

  onScopeDispose(() => {
    stop()
    options.onStop()
  })

  return { start }
}
