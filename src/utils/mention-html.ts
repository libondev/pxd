import type {
  MentionData,
  MentionHtmlToTextOptions,
  MentionHtmlToken,
} from '../components/mention/types'

const MENTION_TAG = 'MENTION'
export const MENTION_TAG_LOWER = MENTION_TAG.toLowerCase()

/** Where a rendered chip mounts the caller's prefix slot. */
export const MENTION_PREFIX_ATTR = 'data-mention-prefix'

/** A chip's custom metadata lives in attributes under this prefix. */
const MENTION_DATA_PREFIX = 'data-'

/** Elements that start a line of their own, typed or pasted. */
const BLOCK_TAGS = new Set([
  'ADDRESS',
  'ARTICLE',
  'ASIDE',
  'BLOCKQUOTE',
  'DD',
  'DIV',
  'DT',
  'FIGCAPTION',
  'FIGURE',
  'FOOTER',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HEADER',
  'LI',
  'MAIN',
  'NAV',
  'P',
  'PRE',
  'SECTION',
])

/** The trigger a chip falls back to when its markup carries no `trigger` attribute. */
export const DEFAULT_TRIGGER = '@'

/**
 * A collapsed selection sitting right after a `contenteditable=false` element is
 * not representable; Android resolves it *into* the element, the IME then finds
 * no editable context and hides the keyboard. A zero-width space after every chip
 * gives the caret a real text node to live in. It also anchors the empty editor and
 * any empty trailing line: unlike a `<br>`, nothing is removed mid-composition when
 * the first IME commit lands. It is stripped on serialize, so it never reaches the
 * public HTML, the v-model or the server.
 */
export const CARET_ANCHOR = '\u200B'

/**
 * The space a chip owns on its right. It must be a no-break space: Chrome
 * normalizes a trailing plain space away as soon as the next character is typed
 * into that text node, and the value loses the separation the chip was picked
 * with. Serialization turns it back into an ordinary space.
 */
export const CHIP_SEPARATOR = '\u00A0'

export function createCaretAnchor(): Text {
  return document.createTextNode(CARET_ANCHOR)
}

/**
 * Length of the chip's own prefix — the caret anchor plus at most one separator —
 * at the start of `text`. Zero when the text does not start with an anchor.
 */
export function chipPrefixLength(text: Text): number {
  return /^\u200B[\u00A0 ]?/.exec(text.data)?.[0].length ?? 0
}

export function isMentionElement(node: Node | null | undefined): boolean {
  return !!node && node.nodeType === Node.ELEMENT_NODE && (node as Element).tagName === MENTION_TAG
}

/**
 * Every chip in `root`. Pressing Enter nests content in block elements, so the
 * editor's direct children are not enough.
 */
export function queryMentionElements(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll(MENTION_TAG_LOWER)) as HTMLElement[]
}

/** True for the block containers that own a line the caret can enter. */
export function isBlockElement(node: Node | null | undefined): node is Element {
  return !!node && node.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has((node as Element).tagName)
}

export function getMentionLabel(el: HTMLElement): string {
  const trigger = el.getAttribute('trigger') || DEFAULT_TRIGGER
  // The prefix slot mounts first, so its own text (an emoji icon, say) is the leading slice
  // to drop. Slicing keeps a label the browser split across nodes readable as one.
  const prefix = el.querySelector(`:scope > [${MENTION_PREFIX_ATTR}]`)
  const text = (el.textContent ?? '').slice(prefix?.textContent?.length ?? 0)
  return text.startsWith(trigger) ? text.slice(trigger.length) : text
}

/** The metadata a chip carries, or `undefined` when it carries none. */
export function getMentionData(el: HTMLElement): MentionData | undefined {
  let data: MentionData | undefined

  for (const { name, value } of Array.from(el.attributes)) {
    if (name.startsWith(MENTION_DATA_PREFIX)) {
      data ??= {}
      data[name.slice(MENTION_DATA_PREFIX.length)] = value
    }
  }

  return data
}

export function createMentionElement(
  key: string,
  label: string,
  trigger: string = DEFAULT_TRIGGER,
  data?: MentionData,
): HTMLElement {
  const el = document.createElement(MENTION_TAG_LOWER)
  el.setAttribute('key', key)

  if (trigger !== DEFAULT_TRIGGER) {
    el.setAttribute('trigger', trigger)
  }

  for (const [name, value] of Object.entries(data ?? {})) {
    el.setAttribute(`${MENTION_DATA_PREFIX}${name}`, value)
  }

  el.setAttribute('contenteditable', 'false')
  el.className = 'pxd-mention--chip'
  el.setAttribute('title', label)
  el.textContent = `${trigger}${label}`
  return el
}

function escapeMentionText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeMentionAttr(text: string): string {
  return escapeMentionText(text).replace(/"/g, '&quot;')
}

/** Escape plain text for paste fallback (newlines → `<br>`). */
export function escapePlainTextAsHtml(text: string): string {
  // The parser rewrites a leftover `\r` into `\n`, which would become a second <br>.
  return escapeMentionText(text.replace(/\r\n?/g, '\n')).replace(/\n/g, '<br>')
}

interface MentionTreeHandlers {
  /** A text node, with the editor's NBSP glue and caret anchors normalised away. */
  onText: (text: string) => void
  /** A legal `<mention>` chip. */
  onMention: (el: HTMLElement) => void
  /** One line ending, already de-duplicated against the block boundaries around it. */
  onBreak: () => void
}

/** A block holds lines when it carries text or a chip; `<br>`s mark them otherwise. */
function blockHoldsContent(el: Element): boolean {
  const text = (el.textContent ?? '').replace(/\u200B/g, '')
  return !!(text || el.querySelector(MENTION_TAG_LOWER))
}

/** The first `<br>` of a content-less block is the line its boundary opened; a trailing caret
 * anchor takes that placeholder's role so the following `<br>`s all count as real breaks. */
function blockOwnBreaks(el: Element): number {
  const breaks = el.getElementsByTagName('br').length
  const last = el.lastChild
  const anchored =
    !!last && last.nodeType === Node.TEXT_NODE && (last.textContent ?? '').includes(CARET_ANCHOR)
  return anchored ? breaks : Math.max(0, breaks - 1)
}

/**
 * The address a pasted link must keep. A browser's address-bar copy carries the
 * page title as the anchor text, and the editor holds plain text only, so the
 * address is the part that would otherwise be lost.
 */
function pastedLinkAddress(el: Element): string | null {
  if (el.tagName !== 'A') {
    return null
  }

  const href = el.getAttribute('href')?.trim() ?? ''
  return /^[a-z][a-z0-9+.-]*:/i.test(href) ? href : null
}

/**
 * Walk a mention DOM tree in document order for every reader of the format: the
 * serializer, the public parser and the paste sanitizer. The line model lives here
 * so none of them re-implements how blocks and `<br>`s become lines.
 */
function walkMentionTree(root: Node, handlers: MentionTreeHandlers): void {
  // Whether the next output may still land on the current line.
  let atLineStart = true

  function emitBreak() {
    handlers.onBreak()
    atLineStart = true
  }

  function walk(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      // Normalize insert glue NBSP so a public value keeps ordinary spaces, and
      // drop the caret anchor so it never reaches the public value.
      const text = (node.textContent ?? '').replace(/\u00A0/g, ' ').replace(/\u200B/g, '')

      if (text) {
        handlers.onText(text)
        atLineStart = text.endsWith('\n')
      }

      return
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return
    }

    const el = node as HTMLElement

    if (isMentionElement(el)) {
      handlers.onMention(el)
      atLineStart = false
      return
    }

    if (el.tagName === 'BR') {
      emitBreak()
      return
    }

    const address = pastedLinkAddress(el)

    if (address) {
      handlers.onText(address)
      atLineStart = false
      return
    }

    if (BLOCK_TAGS.has(el.tagName)) {
      if (!atLineStart) {
        emitBreak()
      }

      if (blockHoldsContent(el)) {
        for (let child = el.firstChild; child; child = child.nextSibling) {
          walk(child)
        }
      } else {
        for (let i = 0, own = blockOwnBreaks(el); i < own; i++) {
          emitBreak()
        }
      }

      // A block keeps its last line even when it stayed empty.
      atLineStart = false
      return
    }

    for (let child = el.firstChild; child; child = child.nextSibling) {
      walk(child)
    }
  }

  for (let child = root.firstChild; child; child = child.nextSibling) {
    walk(child)
  }
}

/**
 * Serialize an editor DOM tree into the public HTML contract:
 * plain text + `<mention key="...">label</mention>` only.
 */
export function serializeMentionHtml(root: HTMLElement): string {
  let result = ''

  walkMentionTree(root, {
    onText: (text) => {
      // Escaping keeps a typed `<` or `&` from coming back as markup on the next parse.
      result += escapeMentionText(text)
    },
    onMention: (el) => {
      const key = el.getAttribute('key') ?? ''
      const label = getMentionLabel(el)
      const trigger = el.getAttribute('trigger')
      const triggerAttr = trigger ? ` trigger="${escapeMentionAttr(trigger)}"` : ''
      const dataAttr = Object.entries(getMentionData(el) ?? {})
        .map(([name, value]) => ` data-${name}="${escapeMentionAttr(value)}"`)
        .join('')
      result += `<${MENTION_TAG_LOWER} key="${escapeMentionAttr(key)}"${triggerAttr}${dataAttr}>${escapeMentionText(label)}</${MENTION_TAG_LOWER}>`
    },
    onBreak: () => {
      result += '\n'
    },
  })

  // A lone <br> (typed, pasted, or inserted by the browser) is not content of its
  // own, so an empty value stays empty.
  return result === '\n' ? '' : result
}

/** Build a DocumentFragment from mention HTML (text + legal `<mention>` only). */
function mentionFragment(html: string): DocumentFragment {
  const fragment = document.createDocumentFragment()
  const doc = new DOMParser().parseFromString(html, 'text/html')

  walkMentionTree(doc.body, {
    onText: (text) => appendPlainText(fragment, text),
    onMention: (el) => appendSanitizedMention(fragment, el),
    onBreak: () => {
      fragment.appendChild(document.createElement('br'))
    },
  })

  return fragment
}

function parseMentionFragment(html: string): DocumentFragment {
  return html ? mentionFragment(html) : document.createDocumentFragment()
}

/**
 * Paste sanitizer: keep legal `<mention key>` nodes; everything else becomes text.
 */
export function sanitizeMentionClipboardHtml(html: string): DocumentFragment {
  return mentionFragment(html)
}

/**
 * Our copies carry the editor's edge line breaks as `\n`, so pasting them back would
 * add a blank line on every round trip.
 */
export function trimMentionEdgeBreaks(fragment: DocumentFragment): DocumentFragment {
  let first = fragment.firstChild

  while (first?.nodeName === 'BR') {
    first.remove()
    first = fragment.firstChild
  }

  let last = fragment.lastChild

  while (last?.nodeName === 'BR') {
    last.remove()
    last = fragment.lastChild
  }

  return fragment
}

/** A keyless `<mention>` is not ours, so it comes back as plain text. */
function appendSanitizedMention(target: Node, el: HTMLElement) {
  const key = el.getAttribute('key')

  if (key == null || key === '') {
    appendPlainText(target, el.textContent ?? '')
    return
  }

  target.appendChild(
    createMentionElement(
      key,
      getMentionLabel(el),
      el.getAttribute('trigger') || DEFAULT_TRIGGER,
      getMentionData(el),
    ),
  )
  // The anchor merges into the text node that follows, so the chip keeps an
  // editable node on its right without splitting the surrounding text.
  target.appendChild(createCaretAnchor())
}

function appendPlainText(target: Node, text: string) {
  const parts = text.split('\n')

  for (let i = 0; i < parts.length; i++) {
    if (parts[i]) {
      const last = target.lastChild

      if (last?.nodeType === Node.TEXT_NODE) {
        last.textContent = (last.textContent ?? '') + parts[i]
      } else {
        target.appendChild(document.createTextNode(parts[i]))
      }
    }

    if (i < parts.length - 1) {
      target.appendChild(document.createElement('br'))
    }
  }
}

function isBreakNode(node: Node | null): boolean {
  return !!node && node.nodeType === Node.ELEMENT_NODE && (node as Element).tagName === 'BR'
}

function isAnchorOnlyText(node: Node): boolean {
  return (
    node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').replaceAll(CARET_ANCHOR, '') === ''
  )
}

function collapseTo(anchor: Text) {
  const selection = window.getSelection()

  if (!selection || selection.rangeCount === 0) {
    return
  }

  const range = document.createRange()
  range.setStart(anchor, anchor.data.length)
  range.collapse(true)
  selection.removeAllRanges()
  selection.addRange(range)
}

function collapsedRangeIn(el: HTMLElement): Range | null {
  const selection = window.getSelection()
  const range = selection?.rangeCount ? selection.getRangeAt(0) : null

  if (!range?.collapsed) {
    return null
  }

  return range.startContainer === el || el.contains(range.startContainer) ? range : null
}

/** Replaces Blink's trailing placeholder `<br>` or an empty container with a caret anchor. */
function normalizeContainer(el: HTMLElement) {
  const range = collapsedRangeIn(el)
  let tail = el.lastChild

  while (tail && tail.nodeType === Node.TEXT_NODE && (tail.textContent ?? '') === '') {
    tail = tail.previousSibling
  }

  if (tail && isBreakNode(tail)) {
    const anchor = createCaretAnchor()
    const index = Array.prototype.indexOf.call(el.childNodes, tail)
    el.replaceChild(anchor, tail)

    if (
      range &&
      ((range.startContainer === el && range.startOffset >= index) || range.startContainer === tail)
    ) {
      collapseTo(anchor)
    }

    return
  }

  if (Array.from(el.childNodes).some((node) => !isAnchorOnlyText(node))) {
    return
  }

  const only = el.childNodes.length === 1 ? el.firstChild : null

  if (only && only.nodeType === Node.TEXT_NODE && only.textContent === CARET_ANCHOR) {
    return
  }

  const anchor = createCaretAnchor()
  el.replaceChildren(anchor)

  if (range) {
    collapseTo(anchor)
  }
}

/**
 * Keeps every editable line end in a real text node. Blink treats a trailing or
 * lone `<br>` as a placeholder and removes it on the next edit; when that edit is
 * an IME composition it aborts the composition and the IME submits the text a
 * second time. The placeholder is swapped for the caret anchor instead.
 */
export function normalizeMentionCaretAnchors(root: HTMLElement) {
  normalizeContainer(root)

  const elements = Array.from(root.querySelectorAll('*'))

  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i]!

    if (!BLOCK_TAGS.has(el.tagName) || el.closest(MENTION_TAG_LOWER)) {
      continue
    }

    normalizeContainer(el as HTMLElement)
  }

  if (serializeMentionHtml(root) !== '') {
    return
  }

  const only = root.childNodes.length === 1 ? root.firstChild : null

  if (only?.nodeType === Node.TEXT_NODE && only.textContent === CARET_ANCHOR) {
    return
  }

  const range = collapsedRangeIn(root)
  const anchor = createCaretAnchor()
  root.replaceChildren(anchor)

  if (range) {
    collapseTo(anchor)
  }
}

export function setMentionEditorContent(root: HTMLElement, html: string) {
  root.replaceChildren()
  root.appendChild(parseMentionFragment(html))

  // Public value newlines are real breaks with an editable empty line after them;
  // the parser's trailing `<br>` would otherwise read as Blink's placeholder.
  if (isBreakNode(root.lastChild) && serializeMentionHtml(root) !== '') {
    root.appendChild(createCaretAnchor())
  }

  normalizeMentionCaretAnchors(root)
}

/**
 * Parse the public mention HTML contract (text + legal `<mention>` only) into a
 * flat token list. Blocks and `<br>` become `\n` text, so joining the text
 * tokens matches the plain-text form of the value.
 */
export function parseMentionHtml(html: string): MentionHtmlToken[] {
  const tokens: MentionHtmlToken[] = []

  if (!html) {
    return tokens
  }

  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')

  function appendText(text: string) {
    if (!text) {
      return
    }

    const last = tokens[tokens.length - 1]

    if (last?.type === 'text') {
      last.text += text
      return
    }

    tokens.push({ type: 'text', text })
  }

  walkMentionTree(doc.body, {
    onText: appendText,
    onMention: (el) => {
      tokens.push({
        type: 'mention',
        key: el.getAttribute('key') ?? '',
        label: getMentionLabel(el),
        trigger: el.getAttribute('trigger') || DEFAULT_TRIGGER,
        data: getMentionData(el),
      })
    },
    onBreak: () => appendText('\n'),
  })

  return tokens
}

/**
 * Plain text of a mention HTML value: chips render as `${trigger}${label}`,
 * or through `chipText` for custom output.
 */
export function mentionHtmlToText(html: string, options?: MentionHtmlToTextOptions): string {
  return parseMentionHtml(html)
    .map((token) =>
      token.type === 'text'
        ? token.text
        : (options?.chipText?.(token) ?? `${token.trigger}${token.label}`),
    )
    .join('')
}
