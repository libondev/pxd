import { onMounted, onUnmounted } from 'vue'

/** Past this length the regex scan and one Range per token cost more than the colors are worth. */
export const MAX_HIGHLIGHT_LENGTH = 20000

/**
 * A streaming block rewrites its text several times a frame; a scan per change costs more than the
 * colors it adds. One run per window keeps a page full of blocks to a few paints a second.
 */
export const HIGHLIGHT_DELAY = 200

const HIGHLIGHT_SELECTOR = 'pre > code, .pxd-code-block--line-code'

type HighlightModule = typeof import('../../utils/_internal/highlight.js')
type Work = (clear: Set<HTMLElement>, highlight: Set<HTMLElement>) => void

const IMPORT_RETRY_DELAY = 30_000
const MAX_IMPORT_ATTEMPTS = 3
const HIGHLIGHT_SLICE_CHARS = 8_000
const HIGHLIGHT_SLICE_BLOCKS = 8
const IDLE_TIMEOUT = 250

let modulePromise: Promise<HighlightModule | null> | null = null
const queue = new Set<Work>()
let flushing = false
let timer: ReturnType<typeof setTimeout> | undefined
let retryAfter = 0
let importAttempts = 0

function isHighlightSupported() {
  return typeof CSS !== 'undefined' && 'highlights' in CSS && 'Highlight' in globalThis
}

function loadModule(): Promise<HighlightModule | null> {
  if (modulePromise) {
    return modulePromise
  }

  // A transient network failure must not disable highlighting for the rest of the session,
  // but a permanently missing module must not be re-requested forever either: allow a few
  // spaced attempts, then stop importing for the rest of the page lifetime.
  if (importAttempts >= MAX_IMPORT_ATTEMPTS || Date.now() < retryAfter) {
    return Promise.resolve(null)
  }

  importAttempts++

  modulePromise = import('../../utils/_internal/highlight.js').catch(() => {
    modulePromise = null
    retryAfter = Date.now() + IMPORT_RETRY_DELAY

    return null
  })

  return modulePromise
}

function nextIdle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof document !== 'undefined' && document.hidden) {
      const onVisible = () => {
        if (document.hidden) {
          return
        }

        document.removeEventListener('visibilitychange', onVisible)
        resolve()
      }

      document.addEventListener('visibilitychange', onVisible)
      return
    }

    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => resolve(), { timeout: IDLE_TIMEOUT })
      return
    }

    setTimeout(resolve, 0)
  })
}

function sliceOf(
  elements: readonly HTMLElement[],
  start: number,
): { slice: HTMLElement[]; next: number } {
  let end = start
  let chars = 0

  while (end < elements.length) {
    const element = elements[end]!
    const length = element.textContent?.length ?? 0

    if (
      end > start &&
      (end - start >= HIGHLIGHT_SLICE_BLOCKS || chars + length > HIGHLIGHT_SLICE_CHARS)
    ) {
      break
    }

    chars += length
    end += 1
  }

  return { slice: elements.slice(start, end), next: end }
}

async function highlightInSlices(module: HighlightModule, elements: readonly HTMLElement[]) {
  let index = 0

  while (index < elements.length) {
    const { slice, next } = sliceOf(elements, index)

    index = next
    await module.highlightBlocks(slice)

    if (index < elements.length) {
      await nextIdle()
    }
  }
}

async function flush() {
  if (flushing) {
    return
  }

  if (!isHighlightSupported()) {
    queue.clear()
    return
  }

  if (!queue.size) {
    return
  }

  flushing = true
  const clear = new Set<HTMLElement>()
  const highlight = new Set<HTMLElement>()
  const work = [...queue]

  queue.clear()

  for (const job of work) {
    job(clear, highlight)
  }

  for (const element of clear) {
    highlight.delete(element)
  }

  try {
    const module = await loadModule()

    if (module) {
      if (clear.size) {
        module.clearBlocks(clear)
      }

      if (highlight.size) {
        await highlightInSlices(module, [...highlight])
      }
    }
  } catch {
  } finally {
    flushing = false

    if (queue.size) {
      scheduleHighlight()
    }
  }
}

function scheduleHighlight() {
  if (!isHighlightSupported()) {
    return
  }

  if (timer !== undefined || flushing) {
    return
  }

  timer = setTimeout(() => {
    timer = undefined
    void flush()
  }, HIGHLIGHT_DELAY)
}

export function useCodeHighlight(
  target: () => ParentNode | null | undefined,
  canHighlight: () => boolean = () => true,
) {
  let elements = new Set<HTMLElement>()

  const sync: Work = (clear, highlight) => {
    const root = target()
    const active = Boolean(root && canHighlight())
    const current =
      active && root ? [...root.querySelectorAll<HTMLElement>(HIGHLIGHT_SELECTOR)] : []
    const next = new Set(current)

    for (const element of elements) {
      if (!next.has(element)) {
        clear.add(element)
      }
    }

    elements = next

    if (active) {
      for (const element of current) {
        highlight.add(element)
      }
    }
  }

  const request = () => {
    if (!isHighlightSupported()) {
      return
    }

    queue.add(sync)
    scheduleHighlight()
  }

  onMounted(request)

  onUnmounted(() => {
    queue.delete(sync)

    if (!elements.size) {
      return
    }

    const removed = elements
    elements = new Set()
    queue.add((clear) => {
      for (const element of removed) {
        clear.add(element)
      }
    })

    if (!flushing && timer === undefined) {
      void flush()
    } else {
      scheduleHighlight()
    }
  })

  return { scheduleHighlight: request }
}
