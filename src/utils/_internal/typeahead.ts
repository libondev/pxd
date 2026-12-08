import { isCompositionKeydown } from '../event.js'

/** Whether a key press types a character a typeahead should search for. */
export function isTypeaheadKey(event: KeyboardEvent): boolean {
  return (
    event.key.length === 1 &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !isCompositionKeydown(event)
  )
}

export interface Typeahead {
  /**
   * The index a typed character moves to, or -1. `labels` are the items in the order they
   * show, `current` where the search starts.
   */
  search: (key: string, labels: readonly string[], current: number) => number
  /** Whether a query is in progress, so Space continues it rather than activating. */
  active: () => boolean
}

/**
 * Typeahead as the WAI-ARIA practices ask of lists and trees: typed characters build a
 * query that clears after `timeout` ms, and the next item whose label starts with it wins.
 * Pressing the same character again steps through the items that start with it.
 */
export function createTypeahead(timeout = 500): Typeahead {
  let query = ''
  let last = ''
  let stepping = false
  let timer: ReturnType<typeof setTimeout> | undefined

  function reset(): void {
    query = ''
    last = ''
    stepping = false
    clearTimeout(timer)
  }

  function scan(labels: readonly string[], prefix: string, start: number): number {
    const count = labels.length

    for (let step = 0; step < count; step++) {
      const index = (((start + step) % count) + count) % count

      if (labels[index].toLowerCase().startsWith(prefix)) {
        return index
      }
    }

    return -1
  }

  function search(key: string, labels: readonly string[], current: number): number {
    // Space only continues a query. Before one, it is the key that activates.
    if (key.length !== 1 || (key === ' ' && !query)) {
      return -1
    }

    clearTimeout(timer)
    timer = setTimeout(reset, timeout)

    const char = key.toLowerCase()

    stepping = char === last && (stepping || query.length === 1)
    last = char
    query += char

    if (stepping) {
      const whole = scan(labels, query, Math.max(current, 0))

      return whole !== -1 ? whole : scan(labels, char, query.length === 1 ? current + 1 : current)
    }

    return scan(labels, query, query.length === 1 ? current + 1 : Math.max(current, 0))
  }

  return {
    search,
    active: () => query.length > 0,
  }
}
