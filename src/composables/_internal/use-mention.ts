import type { ListFilterMethodFn, ListOptions } from '../../components/list/types'
import type {
  MentionClickPayload,
  MentionData,
  MentionRemoteFilterFn,
  MentionRemovePayload,
} from '../../components/mention/types'
import type { ComputedRef, MaybeRefOrGetter, Ref, ShallowRef } from 'vue'
import { computed, onScopeDispose, shallowRef, toValue, watch } from 'vue'
import {
  CARET_ANCHOR,
  CHIP_SEPARATOR,
  DEFAULT_TRIGGER,
  MENTION_PREFIX_ATTR,
  MENTION_TAG_LOWER,
  chipPrefixLength,
  createCaretAnchor,
  createMentionElement,
  escapePlainTextAsHtml,
  getMentionData,
  getMentionLabel,
  isBlockElement,
  isMentionElement,
  normalizeMentionCaretAnchors,
  sanitizeMentionClipboardHtml,
  serializeMentionHtml,
  setMentionEditorContent,
  trimMentionEdgeBreaks,
} from '../../utils/mention-html.js'
import { debounce } from '../../utils/timing.js'
import { filterListOptions } from './use-list-search.js'
import { isListOptionGroup } from './use-selected-list-item.js'

export interface UseMentionOptions {
  editorRef: Ref<HTMLElement | undefined>
  modelValue: MaybeRefOrGetter<string>
  triggers?: MaybeRefOrGetter<string[]>
  disabled?: MaybeRefOrGetter<boolean>
  submitOnEnter?: MaybeRefOrGetter<boolean>
  inlineQuery?: MaybeRefOrGetter<boolean>
  filterDebounce?: MaybeRefOrGetter<boolean>
  filterMethod?: MaybeRefOrGetter<ListFilterMethodFn | undefined>
  remoteFilter?: MaybeRefOrGetter<MentionRemoteFilterFn | undefined>
  resolveOptions?: (trigger: string) => ListOptions | Promise<ListOptions>
  onEditorChange?: (editor: HTMLElement) => void
  onUpdate?: (html: string) => void
  onSubmit?: (html: string) => void
  onMentionClick?: (payload: MentionClickPayload) => void
  onMentionRemove?: (payload: MentionRemovePayload) => void
}

export interface UseMentionReturn {
  isEmpty: ShallowRef<boolean>
  isComposing: ShallowRef<boolean>
  suggestVisible: ShallowRef<boolean>
  activeTrigger: ShallowRef<string>
  filterKeyword: ShallowRef<string>
  listOptions: ShallowRef<ListOptions>
  isPending: ShallowRef<boolean>
  isEmptyResult: ComputedRef<boolean>
  openSuggest: (trigger?: string) => void
  closeSuggest: () => void
  setKeyword: (query: string) => void
  insertMention: (key: string, label: string, trigger?: string, data?: MentionData) => boolean
  focus: () => void
  blur: () => void
  clear: () => void
  setText: (text: string) => void
  insertText: (text: string) => boolean
  replaceQuery: (text: string) => boolean
  restoreCaret: () => void
  onBeforeInput: (ev: InputEvent) => void
  onInput: () => void
  onKeydown: (ev: KeyboardEvent) => void
  onPaste: (ev: ClipboardEvent) => void
  onClick: (ev: MouseEvent) => void
  onCopyOrCut: (ev: ClipboardEvent) => void
  onCompositionStart: () => void
  onCompositionEnd: () => void
}

const ASYNC_FILTER_DEBOUNCE = 200
const DEFAULT_TRIGGERS = [DEFAULT_TRIGGER]

function isOptionsEmpty(options: ListOptions): boolean {
  if (!options.length) {
    return true
  }

  return options.every((entry) => (isListOptionGroup(entry) ? entry.options.length === 0 : false))
}

function setSelection(range: Range) {
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

function collapseCaret(node: Node, offset: number) {
  const range = document.createRange()
  range.setStart(node, offset)
  range.collapse(true)
  setSelection(range)
}

function boundaryBefore(container: Node, offset: number): string {
  if (container.nodeType === Node.TEXT_NODE) {
    if (offset > 0) {
      return (container.textContent ?? '').charAt(offset - 1)
    }

    container = container.previousSibling as Node
  } else if (container.nodeType === Node.ELEMENT_NODE) {
    container = (offset > 0 ? container.childNodes[offset - 1] : container.previousSibling) as Node
  }

  while (container?.nodeType === Node.TEXT_NODE) {
    const text = container.textContent ?? ''

    if (text.length) {
      return text.charAt(text.length - 1)
    }

    container = container.previousSibling as Node
  }

  if (!container) {
    return 'start'
  }

  if (isMentionElement(container)) {
    return 'mention'
  }

  return container.nodeName === 'BR' ? '\n' : 'start'
}

function isTriggerBoundary(container: Node, offset: number): boolean {
  const before = boundaryBefore(container, offset)
  return before === 'start' || before === 'mention' || /\s/.test(before) || before === CARET_ANCHOR
}

function needsSeparator(node: Node | null): boolean {
  if (!node) {
    return true
  }

  if (node.nodeType === Node.TEXT_NODE) {
    return !/^\s/.test((node as Text).data)
  }

  return (node as Element).nodeName !== 'BR'
}

function fragmentToPlainText(fragment: DocumentFragment): string {
  let text = ''

  for (let node = fragment.firstChild; node; node = node.nextSibling) {
    if (node.nodeType === Node.TEXT_NODE) {
      text += (node as Text).data
    } else if (node.nodeName === 'BR') {
      text += '\n'
    }
  }

  return text
}

/** Combined mention editor (DOM sync, triggers, chips, undo-safe paste/cut) and suggest state. */
export function useMention({
  editorRef,
  modelValue,
  triggers = DEFAULT_TRIGGERS,
  disabled = false,
  submitOnEnter = true,
  inlineQuery = false,
  filterDebounce = true,
  filterMethod,
  remoteFilter,
  resolveOptions,
  onUpdate,
  onSubmit,
  onEditorChange,
  onMentionClick,
  onMentionRemove,
}: UseMentionOptions): UseMentionReturn {
  const isComposing = shallowRef(false)
  const isEmpty = shallowRef(!toValue(modelValue))
  const suggestVisible = shallowRef(false)
  const activeTrigger = shallowRef('')
  const filterKeyword = shallowRef('')
  const listOptions = shallowRef<ListOptions>([])
  const isPending = shallowRef(false)

  const sortedTriggers = computed(() =>
    (toValue(triggers) || DEFAULT_TRIGGERS).filter(Boolean).sort((a, b) => b.length - a.length),
  )
  const isEmptyResult = computed(
    () => !!filterKeyword.value.trim() && !isPending.value && isOptionsEmpty(listOptions.value),
  )

  let triggerRange: Range | null = null
  let triggerKeyword = DEFAULT_TRIGGER
  let restoreRange: Range | null = null
  let restoreTimer: ReturnType<typeof setTimeout> | null = null
  let lastEmittedHtml = ''
  let pendingAtInsert = false
  let inlineQueryActive = false
  let lastInlineQuery = ''
  let suppressNativeInput = false
  let filterRequestId = 0

  // --- Suggest options & filtering ---

  const runFilterDebounced = debounce((query: string, trigger: string) => {
    void runFilter(query, trigger)
  }, ASYNC_FILTER_DEBOUNCE)

  function cancelPendingFilter() {
    isPending.value = false
    filterRequestId += 1
    runFilterDebounced.cancel()
  }

  async function settlePending(requestId: number, load: () => Promise<ListOptions>) {
    isPending.value = true

    try {
      const result = await load()

      if (requestId === filterRequestId) {
        listOptions.value = result
      }
    } catch {
      if (requestId === filterRequestId) {
        listOptions.value = []
      }
    } finally {
      if (requestId === filterRequestId) {
        isPending.value = false
      }
    }
  }

  function applyLocalFilter(options: ListOptions, query: string): ListOptions {
    return query ? filterListOptions(options, query, toValue(filterMethod)) : options
  }

  async function runFilter(query: string, trigger: string) {
    const requestId = ++filterRequestId
    const trimmed = query.trim()
    const remote = toValue(remoteFilter)

    if (trimmed && remote) {
      await settlePending(requestId, async () => {
        const result = await remote(trimmed, trigger)
        return Array.isArray(result) ? result : []
      })
      return
    }

    const result = resolveOptions ? resolveOptions(trigger) : []

    if (!(result instanceof Promise)) {
      isPending.value = false
      listOptions.value = applyLocalFilter(result, trimmed)
      return
    }

    await settlePending(requestId, async () => applyLocalFilter(await result, trimmed))
  }

  function openSuggest(trigger?: string) {
    if (toValue(disabled) || suggestVisible.value) {
      return
    }

    const keyword = trigger ?? toValue(triggers)?.[0] ?? DEFAULT_TRIGGER
    activeTrigger.value = keyword
    filterKeyword.value = ''
    void runFilter('', keyword)
    suggestVisible.value = true

    if (toValue(inlineQuery)) {
      editorRef.value?.focus({ preventScroll: true })
    }
  }

  function closeSuggest() {
    if (suggestVisible.value) {
      suggestVisible.value = false
    } else {
      cancelPendingFilter()
    }
  }

  function setKeyword(query: string) {
    const trigger = activeTrigger.value
    filterKeyword.value = query

    if (!query.trim() || !toValue(remoteFilter)) {
      runFilterDebounced.cancel()
      void runFilter(query, trigger)
      return
    }

    if (!toValue(filterDebounce)) {
      void runFilter(query, trigger)
      return
    }

    isPending.value = true
    runFilterDebounced(query, trigger)
  }

  // --- DOM sync, caret & undo-preserving mutations ---

  function clearTriggerRange() {
    triggerRange = null
    triggerKeyword = DEFAULT_TRIGGER
    restoreRange = null
    inlineQueryActive = false
    lastInlineQuery = ''
  }

  function cancelScheduledRestore() {
    if (restoreTimer != null) {
      clearTimeout(restoreTimer)
      restoreTimer = null
    }
  }

  function ensureLeadingAnchor(mention: HTMLElement): Text | null {
    const prev = mention.previousSibling

    if (prev?.nodeType === Node.TEXT_NODE) {
      const text = prev as Text

      if (!text.data) {
        text.data = CARET_ANCHOR
      }

      return text
    }

    if (!mention.parentNode) {
      return null
    }

    const anchor = createCaretAnchor()
    mention.parentNode.insertBefore(anchor, mention)
    return anchor
  }

  function ensureCaretAnchors() {
    const editor = editorRef.value

    if (!editor) {
      return
    }

    const mentions = editor.getElementsByTagName(MENTION_TAG_LOWER)

    for (let i = 0; i < mentions.length; i++) {
      const node = mentions[i]!
      ensureLeadingAnchor(node as HTMLElement)

      const next = node.nextSibling

      if (next?.nodeType === Node.TEXT_NODE) {
        const text = next as Text

        if (!text.data.includes(CARET_ANCHOR)) {
          text.data = CARET_ANCHOR + text.data
        }
      } else {
        node.parentNode?.insertBefore(createCaretAnchor(), next ?? null)
      }
    }
  }

  function pureCaretAnchor(node: Node | null | undefined): Text | null {
    return node?.nodeType === Node.TEXT_NODE && (node as Text).data === CARET_ANCHOR
      ? (node as Text)
      : null
  }

  function trailingLineContainer(editor: HTMLElement): Node {
    let container: Node = editor

    while (container.lastChild && isBlockElement(container.lastChild)) {
      container = container.lastChild
    }

    return container
  }

  function emitHTML() {
    const editor = editorRef.value

    if (!editor) {
      return
    }

    normalizeMentionCaretAnchors(editor)
    const html = serializeMentionHtml(editor)
    isEmpty.value = html === ''
    lastEmittedHtml = html
    onEditorChange?.(editor)
    onUpdate?.(html)
  }

  function applyHTML(html: string): string {
    const editor = editorRef.value

    if (!editor) {
      return ''
    }

    clearTriggerRange()
    cancelScheduledRestore()

    setMentionEditorContent(editor, html)
    ensureCaretAnchors()
    normalizeMentionCaretAnchors(editor)
    const serialized = serializeMentionHtml(editor)
    isEmpty.value = serialized === ''
    lastEmittedHtml = serialized
    onEditorChange?.(editor)
    return serialized
  }

  function restoreCaret() {
    cancelScheduledRestore()

    restoreTimer = setTimeout(() => {
      restoreTimer = null
      const editor = editorRef.value
      const range = restoreRange
      clearTriggerRange()
      editor?.focus({ preventScroll: true })

      try {
        if (editor && range && editor.contains(range.startContainer)) {
          setSelection(range)
        }
      } catch {
        // Stale range after DOM changes; focus alone is enough.
      }
    }, 0)
  }

  function isEditorFocused(): boolean {
    const editor = editorRef.value
    const active = document.activeElement
    return !!editor && (editor === active || editor.contains(active))
  }

  function execCommand(command: string, value?: string): boolean {
    if (!isEditorFocused() || typeof document.execCommand !== 'function') {
      return false
    }

    suppressNativeInput = true

    try {
      return document.execCommand(command, false, value)
    } catch {
      return false
    } finally {
      suppressNativeInput = false
    }
  }

  // Routes edits through native execCommand when possible so browser undo/redo stays intact.
  function insertFragment(range: Range, fragment: DocumentFragment) {
    let executed = false

    if (isEditorFocused() && typeof document.execCommand === 'function') {
      setSelection(range)

      if (!fragment.childNodes.length) {
        executed = range.collapsed ? true : execCommand('delete')
      } else if (fragment.querySelector(MENTION_TAG_LOWER)) {
        const host = document.createElement('div')
        host.appendChild(fragment.cloneNode(true))
        executed = execCommand('insertHTML', host.innerHTML)
      } else {
        executed = execCommand('insertText', fragmentToPlainText(fragment))
      }
    }

    if (!executed) {
      range.deleteContents()

      if (fragment.childNodes.length) {
        range.insertNode(fragment)
      }

      range.collapse(false)
      setSelection(range)
    }
  }

  function resolveInsertRange(): Range | null {
    const editor = editorRef.value

    if (!editor) {
      return null
    }

    if (isEmpty.value) {
      const range = document.createRange()
      range.selectNodeContents(editor)
      return range
    }

    const selection = window.getSelection()

    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0)

      if (editor.contains(range.startContainer) && editor.contains(range.endContainer)) {
        return range.cloneRange()
      }
    }

    const range = document.createRange()
    range.selectNodeContents(editor)
    range.collapse(false)
    return range
  }

  // --- Trigger & inline query detection ---

  function findTriggerBeforeCaret(caret: Range): { keyword: string; range: Range } | null {
    let node = caret.startContainer
    let end = caret.startOffset

    if (node.nodeType === Node.ELEMENT_NODE && end > 0) {
      const prev = node.childNodes[end - 1]

      if (prev?.nodeType === Node.TEXT_NODE) {
        node = prev
        end = (prev as Text).data.length
      }
    }

    if (node.nodeType !== Node.TEXT_NODE) {
      return null
    }

    const text = node as Text

    for (const keyword of sortedTriggers.value) {
      const start = end - keyword.length

      if (start >= 0 && text.data.startsWith(keyword, start) && isTriggerBoundary(text, start)) {
        const range = document.createRange()
        range.setStart(text, start)
        range.setEnd(text, end)
        return { keyword, range }
      }
    }

    return null
  }

  function findInlineQuery(caret: Range): { keyword: string; query: string; range: Range } | null {
    if (caret.startContainer.nodeType !== Node.TEXT_NODE) {
      return null
    }

    const text = caret.startContainer as Text
    const end = caret.startOffset
    const content = text.data.slice(0, end)
    let found: { index: number; keyword: string } | null = null

    for (const keyword of sortedTriggers.value) {
      if (content.length < keyword.length) {
        continue
      }

      let index = content.lastIndexOf(keyword, content.length - keyword.length)

      while (index >= 0) {
        if (
          !/\s/.test(content.slice(index + keyword.length)) &&
          isTriggerBoundary(text, index) &&
          (!found || index > found.index)
        ) {
          found = { index, keyword }
          break
        }

        if (index === 0) {
          break
        }

        index = content.lastIndexOf(keyword, index - 1)
      }
    }

    if (!found) {
      return null
    }

    const range = document.createRange()
    range.setStart(text, found.index)
    range.setEnd(text, end)

    return {
      keyword: found.keyword,
      query: content.slice(found.index + found.keyword.length),
      range,
    }
  }

  function endInlineQuery() {
    if (!inlineQueryActive) {
      return
    }

    clearTriggerRange()
    closeSuggest()
  }

  function syncInlineQuery() {
    if (!toValue(inlineQuery) || !suggestVisible.value) {
      return
    }

    const selection = window.getSelection()

    if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) {
      endInlineQuery()
      return
    }

    const caret = selection.getRangeAt(0)
    const span = findInlineQuery(caret)

    if (!span) {
      endInlineQuery()
      return
    }

    inlineQueryActive = true
    triggerRange = span.range
    triggerKeyword = span.keyword
    restoreRange = caret.cloneRange()

    if (span.query !== lastInlineQuery) {
      lastInlineQuery = span.query
      setKeyword(span.query)
    }
  }

  function detectTriggerAfterInput() {
    if (isComposing.value || toValue(disabled) || !pendingAtInsert) {
      return
    }

    pendingAtInsert = false

    const selection = window.getSelection()

    if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) {
      return
    }

    const caret = selection.getRangeAt(0)
    const found = findTriggerBeforeCaret(caret)

    if (!found) {
      return
    }

    restoreRange = caret.cloneRange()
    triggerRange = found.range
    triggerKeyword = found.keyword
    lastInlineQuery = ''
    openSuggest(found.keyword)

    if (toValue(inlineQuery) && suggestVisible.value) {
      inlineQueryActive = true
    }
  }

  // --- Chip operations ---

  function closestMention(node: Node | null | undefined): HTMLElement | null {
    const editor = editorRef.value

    if (!node || !editor) {
      return null
    }

    if (isMentionElement(node)) {
      return node as HTMLElement
    }

    const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement
    const mention = el?.closest?.(MENTION_TAG_LOWER)

    if (!mention || !editor.contains(mention) || !isMentionElement(mention)) {
      return null
    }

    return mention as HTMLElement
  }

  function mentionOwningAnchorDelete(range: Range): HTMLElement | null {
    const { startContainer, endContainer, startOffset } = range

    if (startContainer.nodeType !== Node.TEXT_NODE) {
      return null
    }

    const text = startContainer as Text
    const prev = text.previousSibling

    if (!isMentionElement(prev)) {
      return null
    }

    const to = endContainer === startContainer ? range.endOffset : text.data.length
    const prefix = chipPrefixLength(text)

    if (startOffset <= prefix && to <= prefix) {
      return prev as HTMLElement
    }

    const anchorIndex = text.data.indexOf(CARET_ANCHOR)

    if (anchorIndex < 0 || anchorIndex < startOffset || anchorIndex >= to) {
      return null
    }

    return prev as HTMLElement
  }

  function deleteMentionElement(mention: HTMLElement) {
    const editor = editorRef.value

    if (!editor || !mention.parentNode || !editor.contains(mention)) {
      return
    }

    const next = mention.nextSibling
    const before = mention.previousSibling
    const trailing = next?.nodeType === Node.TEXT_NODE ? (next as Text) : null
    const removed: MentionRemovePayload = {
      key: mention.getAttribute('key') ?? '',
      label: getMentionLabel(mention),
      trigger: mention.getAttribute('trigger') || DEFAULT_TRIGGER,
      data: getMentionData(mention),
      html: serializeMentionHtml(editor),
    }

    cancelScheduledRestore()
    clearTriggerRange()

    mention.remove()
    editor.focus({ preventScroll: true })

    if (trailing) {
      trailing.data = trailing.data.slice(chipPrefixLength(trailing))
    }

    if (
      before?.nodeType === Node.TEXT_NODE &&
      (before as Text).data === CARET_ANCHOR &&
      !isMentionElement(before.previousSibling)
    ) {
      before.remove()
    }

    if (before?.nodeType === Node.TEXT_NODE && editor.contains(before)) {
      collapseCaret(before, before.textContent?.length ?? 0)
    } else if (before && editor.contains(before)) {
      const range = document.createRange()
      range.setStartAfter(before)
      range.collapse(true)
      setSelection(range)
    } else if (next && editor.contains(next)) {
      collapseCaret(next, 0)
    }

    emitHTML()
    onMentionRemove?.(removed)
  }

  function tryDeleteMention(direction: 'backward' | 'forward'): boolean {
    const editor = editorRef.value
    const selection = window.getSelection()

    if (!editor || !selection || selection.rangeCount === 0) {
      return false
    }

    const range = selection.getRangeAt(0)

    if (!selection.isCollapsed) {
      const mention =
        closestMention(range.startContainer) ||
        closestMention(range.endContainer) ||
        (direction === 'backward' ? mentionOwningAnchorDelete(range) : null)

      if (mention) {
        deleteMentionElement(mention)
        return true
      }

      return false
    }

    const { startContainer, startOffset } = range
    const insideMention = closestMention(startContainer)

    if (insideMention) {
      deleteMentionElement(insideMention)
      return true
    }

    if (startContainer.nodeType === Node.TEXT_NODE) {
      const text = startContainer as Text

      if (direction === 'backward') {
        const prev = text.previousSibling

        if (isMentionElement(prev) && startOffset <= chipPrefixLength(text)) {
          deleteMentionElement(prev as HTMLElement)
          return true
        }
      } else {
        const next = text.nextSibling
        const trailing = text.data.slice(startOffset)

        if (isMentionElement(next) && (trailing === '' || trailing === CARET_ANCHOR)) {
          deleteMentionElement(next as HTMLElement)
          return true
        }
      }
    } else if (startContainer.nodeType === Node.ELEMENT_NODE) {
      const sibling =
        startContainer.childNodes[direction === 'backward' ? startOffset - 1 : startOffset]

      if (isMentionElement(sibling)) {
        deleteMentionElement(sibling as HTMLElement)
        return true
      }
    }

    return false
  }

  function isAtEditorEnd(editor: HTMLElement, range: Range): boolean {
    let node: Node | null = range.startContainer

    if (node.nodeType === Node.TEXT_NODE) {
      if (range.startOffset < (node as Text).data.length) {
        return false
      }
    } else if (range.startOffset < node.childNodes.length) {
      return false
    }

    while (node && node !== editor) {
      if (node.nextSibling) {
        return false
      }

      node = node.parentNode
    }

    return node === editor
  }

  function isBreakOnlyBlock(block: Element, anchor: Text): boolean {
    for (const child of Array.from(block.childNodes)) {
      if (child === anchor || child.nodeName === 'BR') {
        continue
      }

      if (child.nodeType === Node.TEXT_NODE && (child as Text).data === '') {
        continue
      }

      return false
    }

    return true
  }

  /** Backspace on the trailing caret anchor removes the line break of the empty last line. */
  function tryDeleteTrailingLineBreak(): boolean {
    const editor = editorRef.value
    const selection = window.getSelection()

    if (!editor || !selection || selection.rangeCount === 0 || !selection.isCollapsed) {
      return false
    }

    const range = selection.getRangeAt(0)

    if (!editor.contains(range.startContainer)) {
      return false
    }

    const container = trailingLineContainer(editor)
    const anchor = pureCaretAnchor(container.lastChild)

    if (!anchor || isMentionElement(anchor.previousSibling)) {
      return false
    }

    if (range.startContainer !== anchor && !isAtEditorEnd(editor, range)) {
      return false
    }

    const parent = anchor.parentNode

    if (!parent) {
      return false
    }

    const block = parent !== editor && isBlockElement(parent) ? parent : null
    const previous = anchor.previousSibling

    if (block && isBreakOnlyBlock(block, anchor)) {
      const breaks = Array.from(block.childNodes).filter((child) => child.nodeName === 'BR')

      if (breaks.length > 1 && previous?.nodeName === 'BR') {
        previous.remove()
      } else {
        const host = block.parentNode

        if (!host) {
          return false
        }

        host.insertBefore(anchor, block)
        block.remove()
      }
    } else if (previous?.nodeName === 'BR') {
      previous.remove()
    } else {
      return false
    }

    collapseCaret(anchor, 0)
    emitHTML()
    return true
  }

  function placeCaretBesideMention(mention: HTMLElement, side: 'before' | 'after') {
    const sibling = side === 'before' ? mention.previousSibling : mention.nextSibling

    if (sibling?.nodeType === Node.TEXT_NODE) {
      const text = sibling as Text

      if (side === 'before') {
        collapseCaret(
          text,
          text.data.endsWith(CARET_ANCHOR) ? text.data.length - 1 : text.data.length,
        )
      } else {
        collapseCaret(text, text.data.startsWith(CARET_ANCHOR) ? 1 : 0)
      }

      return
    }

    const range = document.createRange()

    if (side === 'before') {
      range.setStartBefore(mention)
    } else {
      range.setStartAfter(mention)
    }

    range.collapse(true)
    setSelection(range)
  }

  function moveHomeToLeadingAnchor(): boolean {
    const editor = editorRef.value
    const selection = window.getSelection()

    if (!editor || !selection || selection.rangeCount === 0 || !selection.isCollapsed) {
      return false
    }

    const range = selection.getRangeAt(0)
    let node: Node | null = range.startContainer

    if (!editor.contains(node)) {
      return false
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element
      node = el.childNodes[range.startOffset] ?? el.childNodes[range.startOffset - 1] ?? null

      if (!node) {
        return false
      }
    }

    // Find the direct child of the current line's block container (or the editor itself).
    while (
      node &&
      node !== editor &&
      node.parentNode !== editor &&
      !/^(DIV|P|LI|BLOCKQUOTE)$/.test(node.parentNode?.nodeName ?? '')
    ) {
      node = node.parentNode
    }

    if (!node || node === editor || !node.parentNode) {
      return false
    }

    // Walk backward to the start of the current line (editor/block start or after <br>).
    let firstOnLine: Node | null = node

    while (firstOnLine.previousSibling && firstOnLine.previousSibling.nodeName !== 'BR') {
      firstOnLine = firstOnLine.previousSibling
    }

    while (
      firstOnLine?.nodeType === Node.TEXT_NODE &&
      (!(firstOnLine as Text).data || (firstOnLine as Text).data === CARET_ANCHOR)
    ) {
      firstOnLine = firstOnLine.nextSibling
    }

    if (!isMentionElement(firstOnLine)) {
      return false
    }

    const leadingMention = firstOnLine as HTMLElement

    // If the text after the chip wrapped onto a later visual line, let native Home stay on that line.
    const mentionRect = leadingMention.getBoundingClientRect()
    const rawCaretRect = range.getBoundingClientRect()
    const caretRect =
      rawCaretRect.height > 0 || rawCaretRect.width > 0
        ? rawCaretRect
        : (range.getClientRects()[0] ?? rawCaretRect)

    if (
      mentionRect.height > 0 &&
      (caretRect.height > 0 || caretRect.width > 0) &&
      caretRect.top >= mentionRect.bottom
    ) {
      return false
    }

    const anchor = ensureLeadingAnchor(leadingMention)

    if (anchor) {
      collapseCaret(anchor, 0)
      return true
    }

    return false
  }

  function stepAcrossMention(direction: 'backward' | 'forward'): boolean {
    const editor = editorRef.value
    const selection = window.getSelection()

    if (!editor || !selection || selection.rangeCount === 0 || !selection.isCollapsed) {
      return false
    }

    const { startContainer, startOffset } = selection.getRangeAt(0)

    if (!editor.contains(startContainer)) {
      return false
    }

    if (startContainer.nodeType === Node.TEXT_NODE) {
      const text = startContainer as Text

      if (direction === 'backward') {
        const prev = text.previousSibling
        const leading = text.data.slice(0, startOffset)

        if (isMentionElement(prev) && (leading === '' || leading === CARET_ANCHOR)) {
          placeCaretBesideMention(prev as HTMLElement, 'before')
          return true
        }
      } else {
        const next = text.nextSibling
        const trailing = text.data.slice(startOffset)

        if (isMentionElement(next) && (trailing === '' || trailing === CARET_ANCHOR)) {
          placeCaretBesideMention(next as HTMLElement, 'after')
          return true
        }
      }

      return false
    }

    if (startContainer.nodeType === Node.ELEMENT_NODE) {
      const sibling =
        startContainer.childNodes[direction === 'backward' ? startOffset - 1 : startOffset]

      if (isMentionElement(sibling)) {
        placeCaretBesideMention(
          sibling as HTMLElement,
          direction === 'backward' ? 'before' : 'after',
        )
        return true
      }
    }

    return false
  }

  function insertMention(
    key: string,
    label: string,
    trigger?: string,
    data?: MentionData,
  ): boolean {
    const editor = editorRef.value

    if (!editor || toValue(disabled)) {
      return false
    }

    let range = triggerRange
    let keyword = triggerKeyword

    if (range && editor.contains(range.startContainer)) {
      if (trigger !== undefined) {
        keyword = trigger
      }
    } else {
      range = resolveInsertRange()
      keyword = trigger ?? DEFAULT_TRIGGER
    }

    if (!range) {
      return false
    }

    range.deleteContents()

    const mention = createMentionElement(key, label, keyword, data)
    range.insertNode(mention)
    ensureLeadingAnchor(mention)

    const sibling = mention.nextSibling
    const anchorText = CARET_ANCHOR + (needsSeparator(sibling) ? CHIP_SEPARATOR : '')
    let anchor: Text

    if (sibling?.nodeType === Node.TEXT_NODE) {
      const text = sibling as Text
      text.textContent = anchorText + (text.textContent ?? '')
      anchor = text
    } else {
      anchor = document.createTextNode(anchorText)
      mention.parentNode?.insertBefore(anchor, sibling ?? null)
    }

    const caret = document.createRange()
    caret.setStart(anchor, anchorText.length)
    caret.collapse(true)

    clearTriggerRange()
    restoreRange = caret
    emitHTML()
    return true
  }

  // --- Imperative actions ---

  function focus() {
    editorRef.value?.focus({ preventScroll: true })
  }

  function blur() {
    editorRef.value?.blur()
  }

  function clear() {
    onUpdate?.(applyHTML(''))
  }

  function setText(text: string) {
    onUpdate?.(applyHTML(escapePlainTextAsHtml(text)))

    const editor = editorRef.value

    if (editor) {
      const range = document.createRange()
      range.selectNodeContents(editor)
      range.collapse(false)
      setSelection(range)
    }
  }

  function insertText(text: string): boolean {
    const range = resolveInsertRange()

    if (!range || toValue(disabled)) {
      return false
    }

    insertFragment(range, sanitizeMentionClipboardHtml(escapePlainTextAsHtml(text)))
    ensureCaretAnchors()
    emitHTML()
    return true
  }

  function replaceQuery(text: string): boolean {
    const editor = editorRef.value
    const range = triggerRange

    if (!editor || toValue(disabled) || !range || !editor.contains(range.startContainer)) {
      return false
    }

    const fragment = text
      ? sanitizeMentionClipboardHtml(escapePlainTextAsHtml(text))
      : document.createDocumentFragment()

    insertFragment(range, fragment)
    clearTriggerRange()

    const selection = window.getSelection()
    restoreRange =
      selection && selection.rangeCount > 0
        ? selection.getRangeAt(0).cloneRange()
        : range.cloneRange()

    ensureCaretAnchors()
    emitHTML()
    return true
  }

  // --- DOM event handlers ---

  function onPaste(ev: ClipboardEvent) {
    if (toValue(disabled)) {
      return
    }

    ev.preventDefault()

    const range = resolveInsertRange()

    if (!range) {
      return
    }

    const clipboard = ev.clipboardData
    const fragment = trimMentionEdgeBreaks(
      sanitizeMentionClipboardHtml(
        clipboard?.getData('text/html') ||
          escapePlainTextAsHtml(clipboard?.getData('text/plain') ?? ''),
      ),
    )

    // An image-only or empty clipboard has nothing this editor can insert; touching the range
    // would select the empty placeholder and leave it that way
    if (!fragment.childNodes.length) {
      return
    }

    insertFragment(range, fragment)
    ensureCaretAnchors()
    emitHTML()
    syncInlineQuery()
  }

  function onBeforeInput(ev: InputEvent) {
    if (suppressNativeInput) {
      return
    }

    if (toValue(disabled)) {
      ev.preventDefault()
      return
    }

    const isInsert =
      ev.inputType === 'insertText' ||
      ev.inputType === 'insertCompositionText' ||
      ev.inputType === 'insertReplacementText'

    pendingAtInsert =
      isInsert && ev.data != null && sortedTriggers.value.some((k) => ev.data!.includes(k))

    if (isComposing.value) {
      return
    }

    if (
      (ev.inputType === 'deleteEntireSoftLine' || ev.inputType.endsWith('Backward')) &&
      (tryDeleteMention('backward') || tryDeleteTrailingLineBreak())
    ) {
      ev.preventDefault()
    } else if (ev.inputType.endsWith('Forward') && tryDeleteMention('forward')) {
      ev.preventDefault()
    }
  }

  function onKeydown(ev: KeyboardEvent) {
    if (toValue(disabled)) {
      return
    }

    if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
      if (!toValue(submitOnEnter)) {
        return
      }

      ev.preventDefault()

      if (editorRef.value && !suggestVisible.value) {
        onSubmit?.(serializeMentionHtml(editorRef.value))
      }

      return
    }

    if (ev.key === 'Backspace' || ev.key === 'Delete') {
      pendingAtInsert = false
    } else if (!ev.isComposing && sortedTriggers.value.includes(ev.key)) {
      pendingAtInsert = true
    }

    if (!ev.isComposing) {
      if (
        ev.key === 'Backspace' &&
        (tryDeleteMention('backward') || tryDeleteTrailingLineBreak())
      ) {
        ev.preventDefault()
      } else if (ev.key === 'Delete' && tryDeleteMention('forward')) {
        ev.preventDefault()
      } else if (
        !suggestVisible.value &&
        !ev.shiftKey &&
        !ev.ctrlKey &&
        !ev.metaKey &&
        !ev.altKey
      ) {
        if (
          (ev.key === 'Home' && moveHomeToLeadingAnchor()) ||
          ((ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') &&
            stepAcrossMention(ev.key === 'ArrowLeft' ? 'backward' : 'forward'))
        ) {
          ev.preventDefault()
        }
      }
    }
  }

  function onInput() {
    if (suppressNativeInput || isComposing.value) {
      return
    }

    ensureCaretAnchors()
    emitHTML()
    detectTriggerAfterInput()
    syncInlineQuery()
  }

  function onCompositionStart() {
    isComposing.value = true
  }

  function onCompositionEnd() {
    isComposing.value = false
    ensureCaretAnchors()
    emitHTML()
    detectTriggerAfterInput()
    syncInlineQuery()
  }

  function onCopyOrCut(ev: ClipboardEvent) {
    const editor = editorRef.value
    const clipboard = ev.clipboardData
    const selection = window.getSelection()

    if (!editor || !clipboard || !selection || selection.rangeCount === 0) {
      return
    }

    const range = selection.getRangeAt(0)
    const source = document.createElement('div')

    if (range.collapsed) {
      for (let child = editor.firstChild; child; child = child.nextSibling) {
        source.appendChild(child.cloneNode(true))
      }
    } else {
      source.appendChild(range.cloneContents())
    }

    for (const prefix of source.querySelectorAll(
      `${MENTION_TAG_LOWER} > [${MENTION_PREFIX_ATTR}]`,
    )) {
      prefix.remove()
    }

    clipboard.setData('text/html', `<meta charset="utf-8">${serializeMentionHtml(source)}`)
    clipboard.setData(
      'text/plain',
      (source.textContent ?? '').replace(/\u200B/g, '').replace(/\u00A0/g, ' '),
    )
    ev.preventDefault()

    if (ev.type === 'cut' && !toValue(disabled) && !range.collapsed) {
      if (!execCommand('delete')) {
        range.deleteContents()
      }

      ensureCaretAnchors()
      emitHTML()
      syncInlineQuery()
    }
  }

  /** A chip is contenteditable=false, so a native click would park the caret inside its markup. */
  function placeCaretBesideClickedMention(mention: HTMLElement, ev: MouseEvent) {
    const editor = editorRef.value
    const selection = window.getSelection()
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null

    if (!editor || !selection || !range) {
      return
    }

    if (!mention.contains(range.startContainer) && !mention.contains(range.endContainer)) {
      return
    }

    const rect = mention.getBoundingClientRect()
    const after = ev.clientX >= rect.left + rect.width / 2
    const sibling = after ? mention.nextSibling : mention.previousSibling

    editor.focus({ preventScroll: true })

    if (sibling?.nodeType === Node.TEXT_NODE) {
      const text = sibling as Text
      const offset = after
        ? chipPrefixLength(text)
        : text.data.endsWith(CARET_ANCHOR)
          ? text.data.length - 1
          : text.data.length

      collapseCaret(text, Math.max(0, Math.min(offset, text.data.length)))
      return
    }

    const caret = document.createRange()

    if (after) {
      caret.setStartAfter(mention)
    } else {
      caret.setStartBefore(mention)
    }

    caret.collapse(true)
    setSelection(caret)
  }

  function onClick(ev: MouseEvent) {
    const mention = closestMention(ev.target as Node | null)

    if (!mention) {
      return
    }

    placeCaretBesideClickedMention(mention, ev)
    onMentionClick?.({
      key: mention.getAttribute('key') ?? '',
      label: getMentionLabel(mention),
      trigger: mention.getAttribute('trigger') || DEFAULT_TRIGGER,
      data: getMentionData(mention),
      event: ev,
    })
  }

  // --- Watchers & cleanup ---

  watch(
    editorRef,
    (el) => {
      if (el) {
        applyHTML(toValue(modelValue))
      }
    },
    { immediate: true, flush: 'sync' },
  )

  watch(
    () => toValue(modelValue),
    (html) => {
      const editor = editorRef.value

      if (!editor || html === lastEmittedHtml) {
        return
      }

      if (html === serializeMentionHtml(editor)) {
        lastEmittedHtml = html
        return
      }

      applyHTML(html)
    },
  )

  watch(suggestVisible, (visible) => {
    if (!visible) {
      cancelPendingFilter()
      triggerRange = null
      triggerKeyword = DEFAULT_TRIGGER
      inlineQueryActive = false
      lastInlineQuery = ''
    }
  })

  onScopeDispose(() => {
    cancelScheduledRestore()
    cancelPendingFilter()
    clearTriggerRange()
  })

  return {
    isEmpty,
    isComposing,
    suggestVisible,
    activeTrigger,
    filterKeyword,
    listOptions,
    isPending,
    isEmptyResult,
    openSuggest,
    closeSuggest,
    setKeyword,
    insertMention,
    focus,
    blur,
    clear,
    setText,
    insertText,
    replaceQuery,
    restoreCaret,
    onBeforeInput,
    onInput,
    onKeydown,
    onPaste,
    onClick,
    onCopyOrCut,
    onCompositionStart,
    onCompositionEnd,
  }
}
