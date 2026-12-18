import type { ListOption } from '../../src/components/list/types'
import type { MentionRemovePayload } from '../../src/components/mention/types'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { ref, shallowRef } from 'vue'
import { useMention } from '../../src/composables/_internal/use-mention'
import {
  CARET_ANCHOR,
  CHIP_SEPARATOR,
  DEFAULT_TRIGGER,
  queryMentionElements,
} from '../../src/utils/mention-html'
import { runWithScope, useSetupWrapper } from '../helpers/setup'

const ZWSP = CARET_ANCHOR
const FILES = [{ label: 'App.vue', value: 'src/App.vue' }]
const COMMANDS = [{ label: 'review', value: 'review' }]

interface Harness {
  editor: HTMLElement
  api: ReturnType<typeof useMention>
  model: ReturnType<typeof ref<string>>
  updates: string[]
  clicks: { key: string; label: string; trigger: string }[]
  removes: MentionRemovePayload[]
  submits: string[]
  destroy: () => void
}

interface HarnessOptions {
  submitOnEnter?: boolean
  inlineQuery?: boolean
  remoteFilter?: (query: string, trigger: string) => ListOption[] | Promise<ListOption[]>
  resolveOptions?: (trigger: string) => ListOption[] | Promise<ListOption[]>
}

const open: Harness[] = []

function createHarness(
  initialHtml = '',
  keywords: string[] = [DEFAULT_TRIGGER],
  options: HarnessOptions = {},
): Harness {
  const editor = document.createElement('div')
  editor.className = 'pxd-mention--editor'
  editor.setAttribute('contenteditable', 'true')
  document.body.appendChild(editor)
  editor.focus()

  const model = ref(initialHtml)
  const updates: string[] = []
  const clicks: { key: string; label: string; trigger: string }[] = []
  const removes: MentionRemovePayload[] = []
  const submits: string[] = []

  const wrapper = useSetupWrapper(() => {
    const editorRef = shallowRef<HTMLElement | undefined>(editor)

    return useMention({
      editorRef,
      modelValue: () => model.value,
      triggers: () => keywords,
      disabled: () => false,
      submitOnEnter: () => options.submitOnEnter ?? true,
      inlineQuery: () => options.inlineQuery ?? false,
      remoteFilter: () => options.remoteFilter,
      resolveOptions: options.resolveOptions,
      onUpdate: (html) => {
        model.value = html
        updates.push(html)
      },
      onSubmit: (html) => {
        submits.push(html)
      },
      onMentionClick: (payload) => {
        clicks.push({ key: payload.key, label: payload.label, trigger: payload.trigger })
      },
      onMentionRemove: (payload) => {
        removes.push(payload)
      },
    })
  })

  const harness: Harness = {
    editor,
    api: wrapper,
    model,
    updates,
    clicks,
    removes,
    submits,
    destroy: wrapper.unmount,
  }

  const api = harness.api
  editor.addEventListener('beforeinput', (e) => api.onBeforeInput(e as InputEvent))
  editor.addEventListener('input', () => api.onInput())
  editor.addEventListener('keydown', (e) => api.onKeydown(e as KeyboardEvent))
  editor.addEventListener('paste', (e) => api.onPaste(e as ClipboardEvent))
  editor.addEventListener('click', (e) => api.onClick(e as MouseEvent))
  editor.addEventListener('copy', (e) => api.onCopyOrCut(e as ClipboardEvent))
  editor.addEventListener('cut', (e) => api.onCopyOrCut(e as ClipboardEvent))
  editor.addEventListener('compositionstart', () => api.onCompositionStart())
  editor.addEventListener('compositionend', () => api.onCompositionEnd())

  open.push(harness)
  return harness
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()

  while (open.length) {
    const h = open.pop()!
    h.destroy()
    h.editor.remove()
  }
})

function textNodes(editor: HTMLElement): Text[] {
  return Array.from(editor.childNodes).filter((n): n is Text => n.nodeType === Node.TEXT_NODE)
}

function chips(editor: HTMLElement): HTMLElement[] {
  return queryMentionElements(editor)
}

function unanchoredChips(editor: HTMLElement): string[] {
  return chips(editor)
    .filter((chip) => {
      const next = chip.nextSibling
      return !next || next.nodeType !== Node.TEXT_NODE || !(next.textContent ?? '').includes(ZWSP)
    })
    .map((chip) => chip.outerHTML)
}

function expectAnchorInvariant(editor: HTMLElement) {
  expect(unanchoredChips(editor)).toEqual([])
}

function caretIn(node: Node, offset: number) {
  const range = document.createRange()
  range.setStart(node, offset)
  range.collapse(true)
  const sel = getSelection()!
  sel.removeAllRanges()
  sel.addRange(range)
}

function caretInsideChip(editor: HTMLElement, offset: number) {
  const chip = chips(editor)[0]
  caretIn(chip.firstChild as Text, offset)
}

function lastText(editor: HTMLElement): Text {
  return textNodes(editor)
    .filter((t) => t.data.length > 0)
    .pop() as Text
}

function typeAtCaret(text: string) {
  const sel = getSelection()!
  const range = sel.getRangeAt(0)
  const node = range.startContainer
  const offset = range.startOffset

  if (node.nodeType === Node.TEXT_NODE) {
    const t = node as Text
    t.textContent = t.data.slice(0, offset) + text + t.data.slice(offset)
  } else {
    const t = document.createTextNode(text)
    ;(node as Element).insertBefore(t, (node as Element).childNodes[offset] ?? null)
  }

  const after = document.createRange()
  after.setStart(node, offset + text.length)
  after.collapse(true)
  sel.removeAllRanges()
  sel.addRange(after)
}

function androidBackspace(h: Harness): boolean {
  const sel = getSelection()!
  const range = sel.getRangeAt(0)

  if (range.startContainer.nodeType !== Node.TEXT_NODE) {
    return false
  }

  const text = range.startContainer as Text
  const from = text.data.length - 1

  if (from < 0) {
    return false
  }

  const doomed = document.createRange()
  doomed.setStart(text, from)
  doomed.setEnd(text, text.data.length)
  sel.removeAllRanges()
  sel.addRange(doomed)

  const ev = new InputEvent('beforeinput', {
    inputType: 'deleteContentBackward',
    bubbles: true,
    cancelable: true,
  })
  h.editor.dispatchEvent(ev)

  if (ev.defaultPrevented) {
    return true
  }

  doomed.deleteContents()
  caretIn(doomed.startContainer, doomed.startOffset)
  h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
  return false
}

function typeTrigger(h: Harness, keyword: string = DEFAULT_TRIGGER) {
  const sel = getSelection()!
  const range = sel.getRangeAt(0)
  const text = range.startContainer as Text
  const offset = range.startOffset

  h.editor.dispatchEvent(
    new InputEvent('beforeinput', {
      inputType: 'insertText',
      data: keyword,
      bubbles: true,
      cancelable: true,
    }),
  )

  text.textContent = text.data.slice(0, offset) + keyword + text.data.slice(offset)
  caretIn(text, offset + keyword.length)
  h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
}

const typeMentionTrigger = (h: Harness) => typeTrigger(h)

function withExecCommand(impl: typeof document.execCommand, run: () => void) {
  const own = Object.getOwnPropertyDescriptor(document, 'execCommand')
  Object.defineProperty(document, 'execCommand', {
    value: impl,
    configurable: true,
    writable: true,
  })

  try {
    run()
  } finally {
    if (own) {
      Object.defineProperty(document, 'execCommand', own)
    } else {
      Reflect.deleteProperty(document, 'execCommand')
    }
  }
}

describe('useMention — editor', () => {
  it('works inside runWithScope without mounting a component', () => {
    const editor = document.createElement('div')
    editor.setAttribute('contenteditable', 'true')
    document.body.appendChild(editor)

    const { result, stop } = runWithScope(() =>
      useMention({
        editorRef: shallowRef<HTMLElement | undefined>(editor),
        modelValue: 'Hi <mention key="1">Alice</mention>',
      }),
    )

    expect(result.isEmpty.value).toBe(false)
    expect(editor.querySelector('mention')?.getAttribute('key')).toBe('1')
    expectAnchorInvariant(editor)

    stop()
    editor.remove()
  })

  it('renders the model into the DOM and keeps the anchor invariant', () => {
    const h = createHarness('Hello <mention key="1">Alice</mention>tail')
    expect(h.editor.querySelector('mention')?.getAttribute('key')).toBe('1')
    expectAnchorInvariant(h.editor)
  })

  it('marks an empty editor as empty and clears the flag once it has content', () => {
    const h = createHarness('')
    expect(h.api.isEmpty.value).toBe(true)

    caretIn(h.editor, 0)
    typeAtCaret('x')
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
    expect(h.api.isEmpty.value).toBe(false)
  })

  it('counts a lone space as content', () => {
    const h = createHarness('')

    caretIn(h.editor, 0)
    typeAtCaret(' ')
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
    expect(h.api.isEmpty.value).toBe(false)

    h.editor.replaceChildren()
    caretIn(h.editor, 0)
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
    expect(h.api.isEmpty.value).toBe(true)
  })

  it('inserts a chip with an anchor and restores the caret into that anchor', async () => {
    const h = createHarness('Hello ')
    caretIn(lastText(h.editor), 6)
    typeMentionTrigger(h)
    expect(h.api.suggestVisible.value).toBe(true)

    expect(h.api.insertMention('u1', 'Alice')).toBe(true)
    expectAnchorInvariant(h.editor)

    const anchor = h.editor.querySelector('mention')!.nextSibling as Text
    expect(anchor.textContent).toBe(ZWSP + CHIP_SEPARATOR)
    expect(h.model.value).toBe('Hello <mention key="u1">Alice</mention> ')

    h.api.restoreCaret()
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(getSelection()!.anchorNode).toBe(anchor)
    expect(getSelection()!.anchorOffset).toBe(2)
  })

  it('inserts a chip carrying its metadata', () => {
    const h = createHarness('')
    caretIn(h.editor, 0)

    expect(h.api.insertMention('cmd', 'cmd', '/', { type: 'command' })).toBe(true)
    expect(h.editor.querySelector('mention')!.getAttribute('data-type')).toBe('command')
    expect(h.model.value).toBe('<mention key="cmd" trigger="/" data-type="command">cmd</mention> ')
  })

  it('removes the chip on the first backspace at its separator', () => {
    const h = createHarness('')
    caretIn(h.editor, 0)
    expect(h.api.insertMention('u1', 'Alice')).toBe(true)

    const anchor = h.editor.querySelector('mention')!.nextSibling as Text
    caretIn(anchor, anchor.data.length)

    const ev = new InputEvent('beforeinput', {
      inputType: 'deleteContentBackward',
      bubbles: true,
      cancelable: true,
    })
    h.editor.dispatchEvent(ev)

    expect(ev.defaultPrevented).toBe(true)
    expect(h.editor.querySelector('mention')).toBeNull()
    expect(h.model.value).toBe('')
  })

  it('replaces the lone <br> Chromium restores after deleting everything', () => {
    const h = createHarness('')
    h.editor.innerHTML = '<br>'
    caretIn(h.editor, 0)
    h.editor.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }),
    )

    expect(h.editor.querySelector('br')).toBeNull()
    expect(h.editor.firstChild?.nodeType).toBe(Node.TEXT_NODE)
    expect(h.editor.firstChild?.textContent).toBe(ZWSP)
    expect(h.model.value).toBe('')
  })

  it('normalizes a lone line break into the caret anchor', () => {
    const h = createHarness('\n')

    expect(h.editor.querySelector('br')).toBeNull()
    expect(h.editor.firstChild?.textContent).toBe(ZWSP)
  })

  it('anchors the editable last line after a trailing line break', () => {
    const h = createHarness('a\n')

    expect(h.editor.querySelector('br')).not.toBeNull()
    expect(h.editor.lastChild?.nodeType).toBe(Node.TEXT_NODE)
    expect(h.editor.lastChild?.textContent).toBe(ZWSP)
    expect(h.model.value).toBe('a\n')
  })

  it('anchors an empty trailing block without changing its line break', () => {
    const h = createHarness('')
    h.editor.innerHTML = 'a<div><br></div>'
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))

    const block = h.editor.querySelector('div')!
    expect(block.lastChild?.textContent).toBe(ZWSP)
    expect(h.model.value).toBe('a\n')
  })

  it('replaces the placeholder of a soft line break instead of adding a line', () => {
    const h = createHarness('')
    h.editor.innerHTML = 'a<br><br>'
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))

    expect(h.editor.querySelectorAll('br')).toHaveLength(1)
    expect(h.editor.lastChild?.nodeType).toBe(Node.TEXT_NODE)
    expect(h.editor.lastChild?.textContent).toBe(ZWSP)
    expect(h.model.value).toBe('a\n')
  })

  it('replaces the placeholder of a soft line break inside a block', () => {
    const h = createHarness('')
    h.editor.innerHTML = '<div>a<br><br></div>'
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))

    const block = h.editor.querySelector('div')!
    expect(block.querySelectorAll('br')).toHaveLength(1)
    expect(block.lastChild?.textContent).toBe(ZWSP)
    expect(h.model.value).toBe('a\n')
  })

  it('leaves the placeholder alone while an IME composition is active', () => {
    const h = createHarness('')
    h.editor.innerHTML = '<br>'
    h.api.onCompositionStart()
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))

    expect(h.editor.innerHTML).toBe('<br>')
  })

  it('replaces the placeholder of an empty middle block without changing its break', () => {
    const h = createHarness('')
    h.editor.innerHTML = 'a<div><br></div>b'
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))

    const block = h.editor.querySelector('div')!
    expect(block.querySelector('br')).toBeNull()
    expect(block.textContent).toBe(ZWSP)
    expect(h.model.value).toBe('a\nb')
  })

  it('replaces only the placeholder of a multi-line empty block', () => {
    const h = createHarness('')
    h.editor.innerHTML = 'a<div><br><br></div>'
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))

    const block = h.editor.querySelector('div')!
    expect(block.querySelectorAll('br')).toHaveLength(1)
    expect(block.lastChild?.textContent).toBe(ZWSP)
    expect(h.model.value).toBe('a\n\n')
  })

  it('removes the trailing line break on backspace instead of the caret anchor', () => {
    const h = createHarness('a\n')
    caretIn(h.editor, h.editor.childNodes.length)
    const ev = new InputEvent('beforeinput', {
      inputType: 'deleteContentBackward',
      bubbles: true,
      cancelable: true,
    })
    h.editor.dispatchEvent(ev)

    expect(ev.defaultPrevented).toBe(true)
    expect(h.editor.querySelector('br')).toBeNull()
    expect(h.model.value).toBe('a')
  })

  it('removes an empty trailing block on backspace instead of leaving its placeholder', () => {
    const h = createHarness('')
    h.editor.innerHTML = 'a<div><br></div>'
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
    caretIn(h.editor, h.editor.childNodes.length)
    const ev = new InputEvent('beforeinput', {
      inputType: 'deleteContentBackward',
      bubbles: true,
      cancelable: true,
    })
    h.editor.dispatchEvent(ev)

    expect(ev.defaultPrevented).toBe(true)
    expect(h.editor.querySelector('div')).toBeNull()
    expect(h.model.value).toBe('a')
  })

  it('separates two chips picked back to back', () => {
    const h = createHarness('')
    caretIn(h.editor, 0)
    expect(h.api.insertMention('u1', 'Alice')).toBe(true)

    const anchor = h.editor.querySelector('mention')!.nextSibling as Text
    caretIn(anchor, anchor.data.length)
    typeMentionTrigger(h)
    expect(h.api.insertMention('u2', 'Bob')).toBe(true)

    expect(h.model.value).toBe('<mention key="u1">Alice</mention> <mention key="u2">Bob</mention> ')
    expectAnchorInvariant(h.editor)
  })

  it('opens the suggest popover for @ at a word boundary only', () => {
    const midWord = createHarness('mail')
    caretIn(lastText(midWord.editor), 4)
    typeMentionTrigger(midWord)
    expect(midWord.api.suggestVisible.value).toBe(false)

    const afterSpace = createHarness('mail ')
    caretIn(lastText(afterSpace.editor), 5)
    typeMentionTrigger(afterSpace)
    expect(afterSpace.api.suggestVisible.value).toBe(true)

    const afterChip = createHarness('<mention key="1">Alice</mention>')
    caretIn(afterChip.editor.querySelector('mention')!.nextSibling as Text, 1)
    typeMentionTrigger(afterChip)
    expect(afterChip.api.suggestVisible.value).toBe(true)
  })

  it('keeps several triggers live at the same time', () => {
    const h = createHarness('Hi ', ['@', '/'])
    caretIn(lastText(h.editor), 3)
    typeTrigger(h, '@')
    expect(h.api.activeTrigger.value).toBe('@')

    h.api.closeSuggest()
    typeAtCaret(' ')
    typeTrigger(h, '/')
    expect(h.api.activeTrigger.value).toBe('/')
  })

  it('records the trigger that opened the popover on the inserted chip', () => {
    const h = createHarness('Hi ', ['@', '/'])
    caretIn(lastText(h.editor), 3)
    typeTrigger(h, '/')

    expect(h.api.activeTrigger.value).toBe('/')
    expect(h.api.insertMention('review', 'review')).toBe(true)
    expect(h.model.value).toBe('Hi <mention key="review" trigger="/">review</mention> ')
    expectAnchorInvariant(h.editor)
  })

  it('prefers the longer trigger when one starts with the other', () => {
    const h = createHarness('Hi ', ['[', '[['])
    caretIn(lastText(h.editor), 3)
    typeTrigger(h, '[[')

    expect(h.api.activeTrigger.value).toBe('[[')
  })

  it('leaves an ordinary character delete to the browser', () => {
    const h = createHarness('<mention key="1">Alice</mention>tail')
    caretIn(lastText(h.editor), 4)
    expect(androidBackspace(h)).toBe(false)
    expect(h.model.value).toBe('<mention key="1">Alice</mention>tai')
    expectAnchorInvariant(h.editor)
  })

  it('takes over the delete that would eat the anchor and removes the whole chip', () => {
    const h = createHarness('<mention key="1">Alice</mention>tail')
    const anchor = h.editor.querySelector('mention')!.nextSibling as Text

    for (let i = 0; i < 4; i++) {
      caretIn(anchor, anchor.data.length)
      expect(androidBackspace(h)).toBe(false)
    }

    expect(h.editor.textContent).toContain('Alice')

    caretIn(anchor, anchor.data.length)
    expect(androidBackspace(h)).toBe(true)
    expect(h.editor.querySelector('mention')).toBeNull()
    expect(h.model.value).toBe('')
  })

  it('keeps the anchor when text is typed right after a chip', () => {
    const h = createHarness('<mention key="1">Alice</mention>')
    const anchor = h.editor.querySelector('mention')!.nextSibling as Text

    caretIn(anchor, 0)
    typeAtCaret('c')
    expect(anchor.data).toBe('c' + ZWSP)
    expectAnchorInvariant(h.editor)

    caretIn(anchor, anchor.data.length)
    expect(androidBackspace(h)).toBe(true)
    expect(h.editor.querySelector('mention')).toBeNull()
  })

  it('re-asserts the anchor when a selection replace removes it', () => {
    const h = createHarness('<mention key="1">Alice</mention>tail')
    const anchor = h.editor.querySelector('mention')!.nextSibling as Text

    anchor.data = 'tail'
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))

    const next = h.editor.querySelector('mention')!.nextSibling as Text
    expect(next.data.startsWith(ZWSP)).toBe(true)
    expectAnchorInvariant(h.editor)
    expect(h.model.value).toBe('<mention key="1">Alice</mention>tail')
  })

  it('restores the anchor after an undo puts a chip back', () => {
    const h = createHarness('<mention key="1">Alice</mention>tail')
    const anchor = h.editor.querySelector('mention')!.nextSibling as Text

    anchor.data = 'tail'
    h.editor.dispatchEvent(new InputEvent('input', { inputType: 'historyUndo', bubbles: true }))

    const next = h.editor.querySelector('mention')!.nextSibling as Text
    expect(next.data.startsWith(ZWSP)).toBe(true)
    expectAnchorInvariant(h.editor)
  })

  it('removes the whole chip when the caret sits inside it', () => {
    const h = createHarness('Hi <mention key="1">Alice</mention>')
    caretInsideChip(h.editor, 2)

    const ev = new InputEvent('beforeinput', {
      inputType: 'deleteContentBackward',
      bubbles: true,
      cancelable: true,
    })
    h.editor.dispatchEvent(ev)

    expect(ev.defaultPrevented).toBe(true)
    expect(h.editor.querySelector('mention')).toBeNull()
    expect(h.model.value).toBe('Hi ')
    expectAnchorInvariant(h.editor)
  })

  it('takes over a delete whose selection sits inside a chip', () => {
    const h = createHarness('Hi <mention key="1">Alice</mention> there')
    const chip = h.editor.querySelector('mention')!
    const label = chip.firstChild as Text
    const range = document.createRange()
    range.setStart(label, 1)
    range.setEnd(label, 4)
    const sel = getSelection()!
    sel.removeAllRanges()
    sel.addRange(range)

    const ev = new InputEvent('beforeinput', {
      inputType: 'deleteContentBackward',
      bubbles: true,
      cancelable: true,
    })
    h.editor.dispatchEvent(ev)

    expect(ev.defaultPrevented).toBe(true)
    expect(h.editor.querySelector('mention')).toBeNull()
    expect(h.model.value).toBe('Hi there')
    expectAnchorInvariant(h.editor)
  })

  it('removes the whole chip on a forward delete and leaves the caret before it', () => {
    const h = createHarness('Hi <mention key="1">Alice</mention> there')
    const before = h.editor.querySelector('mention')!.previousSibling as Text
    caretIn(before, before.data.length)

    const ev = new InputEvent('beforeinput', {
      inputType: 'deleteContentForward',
      bubbles: true,
      cancelable: true,
    })
    h.editor.dispatchEvent(ev)

    expect(ev.defaultPrevented).toBe(true)
    expect(h.editor.querySelector('mention')).toBeNull()
    expect(h.model.value).toBe('Hi there')
    expect(getSelection()!.anchorNode).toBe(before)
    expect(getSelection()!.anchorOffset).toBe(before.data.length)
    expectAnchorInvariant(h.editor)
  })

  it('never emits the caret anchor in an update', () => {
    const h = createHarness('Hello <mention key="1">Alice</mention>tail')
    for (const html of h.updates) {
      expect(html).not.toContain(ZWSP)
    }

    caretIn(lastText(h.editor), 4)
    androidBackspace(h)
    for (const html of h.updates) {
      expect(html).not.toContain(ZWSP)
    }
    expect(h.model.value).not.toContain(ZWSP)
  })

  it('does not rebuild the DOM when the model echoes its own output', async () => {
    const h = createHarness('Hello <mention key="1">Alice</mention>tail')
    const editorBefore = h.editor
    const chipBefore = h.editor.querySelector('mention')

    h.model.value = String(h.model.value)
    await Promise.resolve()

    expect(h.editor).toBe(editorBefore)
    expect(h.editor.querySelector('mention')).toBe(chipBefore)
  })

  it('applies an external model change', async () => {
    const h = createHarness('Hello')
    h.model.value = 'Replaced <mention key="9">Zoe</mention>'
    await Promise.resolve()

    expect(h.editor.querySelector('mention')?.getAttribute('key')).toBe('9')
    expectAnchorInvariant(h.editor)
  })

  it('pastes sanitized content at the caret and keeps the invariant', () => {
    const h = createHarness('Hello ')
    caretIn(lastText(h.editor), 6)

    const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(ev, 'clipboardData', {
      value: {
        getData: (type: string) =>
          type === 'text/html' ? '<b>x</b><mention key="7">Bob</mention>' : 'xBob',
      },
    })
    h.editor.dispatchEvent(ev)

    expect(ev.defaultPrevented).toBe(true)
    expect(h.editor.querySelector('b')).toBeNull()
    expect(h.editor.querySelector('mention')?.getAttribute('key')).toBe('7')
    expectAnchorInvariant(h.editor)
    expect(h.model.value).toBe('Hello x<mention key="7">Bob</mention>')
    expect(h.model.value).not.toContain(ZWSP)
  })

  it('routes plain-text paste through execCommand insertText so native undo survives', () => {
    const h = createHarness('Hello ')
    caretIn(lastText(h.editor), 6)

    const calls: [string, boolean | undefined, string | undefined][] = []

    withExecCommand(
      ((cmd: string, ui?: boolean, val?: string) => {
        calls.push([cmd, ui, val])
        const range = getSelection()!.getRangeAt(0)
        range.deleteContents()
        range.insertNode(document.createTextNode(val ?? ''))
        range.collapse(false)
        // Real browsers dispatch beforeinput & input synchronously inside execCommand.
        h.editor.dispatchEvent(
          new InputEvent('beforeinput', { inputType: 'insertText', data: val, bubbles: true }),
        )
        h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
        return true
      }) as typeof document.execCommand,
      () => {
        const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
        Object.defineProperty(ev, 'clipboardData', {
          value: { getData: (type: string) => (type === 'text/plain' ? '@world' : '') },
        })
        h.editor.dispatchEvent(ev)

        expect(calls).toEqual([['insertText', false, '@world']])
        expect(h.model.value).toBe('Hello @world')
        // Re-entrant input inside execCommand must not double-emit or trigger suggest.
        expect(h.updates).toHaveLength(1)
        expect(h.api.suggestVisible.value).toBe(false)
      },
    )
  })

  it('routes mention HTML paste through execCommand insertHTML so native undo survives', () => {
    const h = createHarness('Hello ')
    caretIn(lastText(h.editor), 6)

    const calls: [string, boolean | undefined, string | undefined][] = []

    withExecCommand(
      ((cmd: string, ui?: boolean, val?: string) => {
        calls.push([cmd, ui, val])
        const range = getSelection()!.getRangeAt(0)
        range.deleteContents()
        const temp = document.createElement('div')
        temp.innerHTML = val ?? ''
        const frag = document.createDocumentFragment()
        while (temp.firstChild) {
          frag.appendChild(temp.firstChild)
        }
        range.insertNode(frag)
        range.collapse(false)
        h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
        return true
      }) as typeof document.execCommand,
      () => {
        const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
        Object.defineProperty(ev, 'clipboardData', {
          value: {
            getData: (type: string) =>
              type === 'text/html' ? '<b>x</b><mention key="7">Bob</mention>' : 'xBob',
          },
        })
        h.editor.dispatchEvent(ev)

        expect(calls).toHaveLength(1)
        expect(calls[0]![0]).toBe('insertHTML')
        expect(calls[0]![2]).toContain('<mention key="7"')
        expect(calls[0]![2]).not.toContain('<b>')
        expect(h.model.value).toBe('Hello x<mention key="7">Bob</mention>')
        expect(h.updates).toHaveLength(1)
        expectAnchorInvariant(h.editor)
      },
    )
  })

  it('routes cut through execCommand delete so native undo survives', () => {
    const h = createHarness('Hello world')
    const text = lastText(h.editor)
    const range = document.createRange()
    range.setStart(text, 6)
    range.setEnd(text, 11)
    const sel = getSelection()!
    sel.removeAllRanges()
    sel.addRange(range)

    const calls: string[] = []

    withExecCommand(
      ((cmd: string) => {
        calls.push(cmd)
        getSelection()!.getRangeAt(0).deleteContents()
        h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
        return true
      }) as typeof document.execCommand,
      () => {
        const store: Record<string, string> = {}
        const ev = new ClipboardEvent('cut', { bubbles: true, cancelable: true })
        Object.defineProperty(ev, 'clipboardData', {
          value: {
            setData: (type: string, value: string) => {
              store[type] = value
            },
          },
        })
        h.editor.dispatchEvent(ev)

        expect(calls).toEqual(['delete'])
        expect(store['text/plain']).toBe('world')
        expect(h.model.value).toBe('Hello ')
        expect(h.updates).toHaveLength(1)
      },
    )
  })

  it('leaves the editor and selection alone when an image-only paste has no text', () => {
    const h = createHarness('')
    const sel = getSelection()!
    const html = h.editor.innerHTML
    const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(ev, 'clipboardData', {
      value: {
        getData: (type: string) =>
          type === 'text/html' ? '<img src="data:image/png;base64,AAAA">' : '',
      },
    })

    h.editor.dispatchEvent(ev)

    expect(ev.defaultPrevented).toBe(true)
    expect(h.editor.innerHTML).toBe(html)
    expect(sel.isCollapsed).toBe(true)
    expect(h.updates).toHaveLength(0)
  })

  it('keeps an existing selection when a paste sanitizes to nothing', () => {
    const h = createHarness('Hello')
    const range = document.createRange()
    range.selectNodeContents(h.editor)
    const sel = getSelection()!
    sel.removeAllRanges()
    sel.addRange(range)
    const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(ev, 'clipboardData', {
      value: {
        getData: (type: string) =>
          type === 'text/html' ? '<img src="data:image/png;base64,AAAA">' : '',
      },
    })

    h.editor.dispatchEvent(ev)

    expect(h.model.value).toBe('Hello')
    expect(sel.isCollapsed).toBe(false)
  })

  it('pastes over the empty placeholder instead of leaving it as a blank line', () => {
    const h = createHarness('')
    expect(h.editor.textContent).toBe(ZWSP)

    const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(ev, 'clipboardData', {
      value: {
        getData: (type: string) =>
          type === 'text/html' ? '<meta charset="utf-8">\nhello\n' : 'hello',
      },
    })
    h.editor.dispatchEvent(ev)

    expect(h.editor.textContent).toBe('hello')
    expect(h.model.value).toBe('hello')
  })

  it('keeps the address of a link copied from a browser address bar', () => {
    const h = createHarness('')

    const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(ev, 'clipboardData', {
      value: {
        getData: (type: string) =>
          type === 'text/html'
            ? '<meta charset="utf-8"><a href="https://example.com/releases/tag/v1.2.3">Release 1.2.3 · example</a>'
            : 'example.com/releases/tag/v1.2.3',
      },
    })
    h.editor.dispatchEvent(ev)

    expect(h.editor.querySelector('a')).toBeNull()
    expect(h.model.value).toBe('https://example.com/releases/tag/v1.2.3')
  })

  it('keeps one line break per CRLF newline in pasted plain text', () => {
    const h = createHarness('')

    const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(ev, 'clipboardData', {
      value: {
        getData: (type: string) => (type === 'text/plain' ? 'one\r\n\r\ntwo' : ''),
      },
    })
    h.editor.dispatchEvent(ev)

    expect(h.editor.querySelectorAll('br')).toHaveLength(2)
    expect(h.model.value).toBe('one\n\ntwo')
  })

  it('keeps the line breaks of pasted html blocks', () => {
    const h = createHarness('')

    const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(ev, 'clipboardData', {
      value: {
        getData: (type: string) =>
          type === 'text/html' ? '<div>one</div><div>two</div>' : 'one\ntwo',
      },
    })
    h.editor.dispatchEvent(ev)

    expect(h.model.value).toBe('one\ntwo')
  })

  it('keeps the value stable across select-all, cut and paste', () => {
    const h = createHarness('hello<br>')
    const store: Record<string, string> = {}

    for (let round = 0; round < 3; round += 1) {
      const range = document.createRange()
      range.selectNodeContents(h.editor)
      const sel = getSelection()!
      sel.removeAllRanges()
      sel.addRange(range)

      const cut = new ClipboardEvent('cut', { bubbles: true, cancelable: true })
      Object.defineProperty(cut, 'clipboardData', {
        value: {
          setData: (type: string, value: string) => {
            store[type] = value
          },
        },
      })
      h.editor.dispatchEvent(cut)

      const paste = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(paste, 'clipboardData', {
        value: { getData: (type: string) => store[type] ?? '' },
      })
      h.editor.dispatchEvent(paste)
    }

    expect(h.editor.querySelector('br')).toBeNull()
    expect(h.model.value).toBe('hello')
  })

  it('copies the public contract instead of the DOM, so no anchor leaks', () => {
    const h = createHarness('Hello <mention key="1">Alice</mention>tail')
    const store: Record<string, string> = {}
    const ev = new ClipboardEvent('copy', { bubbles: true, cancelable: true })
    Object.defineProperty(ev, 'clipboardData', {
      value: {
        setData: (type: string, value: string) => {
          store[type] = value
        },
      },
    })
    h.editor.dispatchEvent(ev)

    expect(ev.defaultPrevented).toBe(true)
    expect(store['text/html']).toContain('<mention key="1">Alice</mention>')
    expect(store['text/html']).not.toContain(ZWSP)
    expect(store['text/plain']).toBe('Hello @Alicetail')
  })

  it('cuts the selection and leaves the remaining chips anchored', () => {
    const h = createHarness(
      '<mention key="1">Alice</mention>keep <mention key="2">Bob</mention>drop',
    )
    const chip = chips(h.editor)[1]
    const range = document.createRange()
    range.setStartBefore(chip)
    range.setEndAfter(chip)
    const sel = getSelection()!
    sel.removeAllRanges()
    sel.addRange(range)

    const store: Record<string, string> = {}
    const ev = new ClipboardEvent('cut', { bubbles: true, cancelable: true })
    Object.defineProperty(ev, 'clipboardData', {
      value: {
        setData: (type: string, value: string) => {
          store[type] = value
        },
      },
    })
    h.editor.dispatchEvent(ev)

    expect(ev.defaultPrevented).toBe(true)
    expect(store['text/plain']).toBe('@Bob')
    expect(store['text/html']).not.toContain(ZWSP)
    expect(h.model.value).toBe('<mention key="1">Alice</mention>keep drop')
    expectAnchorInvariant(h.editor)
  })

  it('reports a chip click with its key and label', () => {
    const h = createHarness('<mention key="1">Alice</mention>')
    h.editor.querySelector('mention')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(h.clicks).toEqual([{ key: '1', label: 'Alice', trigger: DEFAULT_TRIGGER }])
  })

  it('reports a removed chip with the value that brings it back', () => {
    const h = createHarness('Hi <mention key="1">Alice</mention> there')
    const before = h.editor.querySelector('mention')!.previousSibling as Text
    caretIn(before, before.data.length)

    h.editor.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'deleteContentForward',
        bubbles: true,
        cancelable: true,
      }),
    )

    expect(h.removes).toEqual([
      {
        key: '1',
        label: 'Alice',
        trigger: DEFAULT_TRIGGER,
        html: 'Hi <mention key="1">Alice</mention> there',
      },
    ])
    expect(h.model.value).toBe('Hi there')
  })

  it('does not emit while the user is composing', () => {
    const h = createHarness('Hello')
    h.api.onCompositionStart()
    expect(h.api.isComposing.value).toBe(true)

    typeAtCaret('x')
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
    expect(h.updates).toHaveLength(0)

    h.api.onCompositionEnd()
    expect(h.updates).toHaveLength(1)
  })

  it('submits the current html on Enter and keeps Shift+Enter native', () => {
    const h = createHarness('Hello')

    const shift = new KeyboardEvent('keydown', {
      key: 'Enter',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    })
    h.editor.dispatchEvent(shift)
    expect(shift.defaultPrevented).toBe(false)
    expect(h.submits).toEqual([])

    h.editor.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    expect(h.submits).toEqual(['Hello'])
  })

  it('leaves Enter native when submitOnEnter is false', () => {
    const h = createHarness('Hello', [DEFAULT_TRIGGER], { submitOnEnter: false })

    const ev = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    h.editor.dispatchEvent(ev)

    expect(ev.defaultPrevented).toBe(false)
    expect(h.submits).toEqual([])
  })

  it('refuses a mid-word trigger', () => {
    const h = createHarness('foo', ['/'])

    caretIn(lastText(h.editor), 3)
    typeTrigger(h, '/')
    expect(h.api.suggestVisible.value).toBe(false)
  })

  it('inserts a chip with an explicit trigger at the caret when no suggest is open', () => {
    const h = createHarness('Hello ')
    caretIn(lastText(h.editor), 6)

    expect(h.api.insertMention('review', 'review', '/')).toBe(true)
    expect(h.model.value).toBe('Hello <mention key="review" trigger="/">review</mention> ')
    expectAnchorInvariant(h.editor)
  })

  it('setText escapes plain text and parks the caret at the end', () => {
    const h = createHarness('')
    h.api.setText('a < b & c')

    expect(h.model.value).toBe('a &lt; b &amp; c')

    const sel = getSelection()!
    expect(sel.anchorNode).toBe(h.editor)
    expect(sel.anchorOffset).toBe(h.editor.childNodes.length)
  })

  it('insertText writes escaped plain text at the caret', () => {
    const h = createHarness('Hello ')
    caretIn(lastText(h.editor), 6)

    expect(h.api.insertText('a<b\nz')).toBe(true)
    expect(h.model.value).toBe('Hello a&lt;b\nz')
    expectAnchorInvariant(h.editor)
  })

  it('clear empties the editor and emits the empty value', () => {
    const h = createHarness('Hello <mention key="1">Alice</mention>')
    h.api.clear()

    expect(h.model.value).toBe('')
    expect(h.editor.querySelector('mention')).toBeNull()
  })

  it('replaceQuery swaps the active trigger span for escaped text', () => {
    const h = createHarness('Hi ')

    caretIn(lastText(h.editor), 3)
    typeTrigger(h)

    expect(h.api.replaceQuery('hello <b>')).toBe(true)
    expect(h.model.value).toBe('Hi hello &lt;b&gt;')
    expectAnchorInvariant(h.editor)

    expect(h.api.replaceQuery('more')).toBe(false)
  })

  it('replaceQuery with empty text just eats the span', () => {
    const h = createHarness('Hi ')

    caretIn(lastText(h.editor), 3)
    typeTrigger(h)

    expect(h.api.replaceQuery('')).toBe(true)
    expect(h.model.value).toBe('Hi ')
  })

  it('reports the inline query and consumes it with the chip', () => {
    const h = createHarness('Hi ', [DEFAULT_TRIGGER], { inlineQuery: true })

    caretIn(lastText(h.editor), 3)
    typeMentionTrigger(h)
    expect(h.api.filterKeyword.value).toBe('')

    typeAtCaret('a')
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
    expect(h.api.filterKeyword.value).toBe('a')

    typeAtCaret('l')
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
    expect(h.api.filterKeyword.value).toBe('al')

    typeAtCaret('i')
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
    expect(h.api.filterKeyword.value).toBe('ali')

    expect(h.api.insertMention('u1', 'Alice')).toBe(true)
    expect(h.model.value).toBe('Hi <mention key="u1">Alice</mention> ')
    expectAnchorInvariant(h.editor)
  })

  it('ends the inline query on whitespace, including at index 0', () => {
    const h = createHarness('', [DEFAULT_TRIGGER], { inlineQuery: true })

    const text = document.createTextNode('')
    h.editor.replaceChildren(text)
    caretIn(text, 0)
    typeMentionTrigger(h)
    expect(h.api.suggestVisible.value).toBe(true)

    typeAtCaret('a')
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))
    expect(h.api.filterKeyword.value).toBe('a')

    typeAtCaret(' ')
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))

    expect(h.api.suggestVisible.value).toBe(false)
    expect(h.model.value).toBe('@a ')
  })

  it('does not treat a mid-word trigger as an inline query', () => {
    const h = createHarness('mail', [DEFAULT_TRIGGER], { inlineQuery: true })

    caretIn(lastText(h.editor), 4)
    typeAtCaret('@')
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))

    expect(h.api.suggestVisible.value).toBe(false)
    expect(h.api.filterKeyword.value).toBe('')
  })

  it('uses the longest inline trigger when one starts with the other', () => {
    const h = createHarness('Hi ', ['a', 'ab'], { inlineQuery: true })

    caretIn(lastText(h.editor), 3)
    typeTrigger(h, 'ab')
    typeAtCaret('c')
    h.editor.dispatchEvent(new InputEvent('input', { bubbles: true }))

    expect(h.api.activeTrigger.value).toBe('ab')
    expect(h.api.filterKeyword.value).toBe('c')
  })
})

describe('useMention — suggest', () => {
  function setupSuggest(options: {
    remoteFilter?: (query: string, trigger: string) => ListOption[] | Promise<ListOption[]>
    resolve?: (trigger: string) => ListOption[]
  }) {
    const requested: string[] = []
    const h = createHarness('', ['@', '/'], {
      remoteFilter: options.remoteFilter,
      resolveOptions: (trigger) => {
        requested.push(trigger)
        return options.resolve ? options.resolve(trigger) : trigger === '/' ? COMMANDS : FILES
      },
    })

    return { api: h.api, requested }
  }

  it('asks for options through the trigger that opened the popover', () => {
    const { api, requested } = setupSuggest({})

    api.openSuggest('@')
    expect(api.listOptions.value).toBe(FILES)

    api.closeSuggest()
    api.openSuggest('/')
    expect(api.listOptions.value).toBe(COMMANDS)
    expect(requested).toEqual(['@', '/'])
  })

  it('keeps the opening trigger when a new query arrives', () => {
    const { api, requested } = setupSuggest({})

    api.openSuggest('/')
    api.setKeyword('rev')

    expect(api.filterKeyword.value).toBe('rev')
    expect(api.listOptions.value).toEqual([{ label: 'review', value: 'review' }])
    expect(requested).toEqual(['/', '/'])
  })

  it('passes the opening trigger to an async filter', async () => {
    vi.useFakeTimers()

    const remoteFilter = vi.fn((query: string) => [{ label: query, value: query }])
    const { api } = setupSuggest({ remoteFilter })

    api.openSuggest('/')
    api.setKeyword('rev')
    await vi.advanceTimersByTimeAsync(200)

    expect(remoteFilter).toHaveBeenCalledWith('rev', '/')
  })

  it('calls an empty result only for a query that was actually typed', () => {
    const { api } = setupSuggest({ resolve: () => [] })

    api.openSuggest('@')
    expect(api.listOptions.value).toEqual([])
    expect(api.isEmptyResult.value).toBe(false)

    api.setKeyword('zz')
    expect(api.isEmptyResult.value).toBe(true)
  })

  it('does not call an empty result while an async search is in flight', async () => {
    vi.useFakeTimers()

    let resolveFilter!: (options: ListOption[]) => void

    const { api } = setupSuggest({
      remoteFilter: () =>
        new Promise<ListOption[]>((resolve) => {
          resolveFilter = resolve
        }),
    })

    api.openSuggest('@')
    api.setKeyword('zz')

    expect(api.isPending.value).toBe(true)
    expect(api.isEmptyResult.value).toBe(false)

    await vi.advanceTimersByTimeAsync(200)
    expect(api.isPending.value).toBe(true)
    expect(api.isEmptyResult.value).toBe(false)

    resolveFilter!(FILES)
    await vi.advanceTimersByTimeAsync(0)
    expect(api.listOptions.value).toBe(FILES)
    expect(api.isPending.value).toBe(false)
  })
})

describe('caret navigation and leading anchor', () => {
  it('places a leading text anchor before a chip at the start of the editor', () => {
    const h = createHarness('<mention key="1">Alice</mention>')
    const chip = h.editor.querySelector('mention')!

    expect(chip.previousSibling?.nodeType).toBe(Node.TEXT_NODE)
    expect(chip.previousSibling?.textContent).toBe(ZWSP)
    expect(h.model.value).toBe('<mention key="1">Alice</mention>')
  })

  it('crosses a chip in one ArrowLeft and one ArrowRight keypress', () => {
    const h = createHarness('<mention key="1">Alice</mention>\u00A0')
    const chip = h.editor.querySelector('mention')!
    const before = chip.previousSibling as Text
    const after = chip.nextSibling as Text

    // Caret right after ZWSP (just before the separator): one ArrowLeft crosses the chip
    caretIn(after, 1)
    const left = new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true })
    h.api.onKeydown(left)

    expect(left.defaultPrevented).toBe(true)
    expect(getSelection()!.anchorNode).toBe(before)
    expect(getSelection()!.anchorOffset).toBe(0)

    // One ArrowRight from the leading anchor crosses back to after ZWSP
    const right = new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true })
    h.api.onKeydown(right)

    expect(right.defaultPrevented).toBe(true)
    expect(getSelection()!.anchorNode).toBe(after)
    expect(getSelection()!.anchorOffset).toBe(1)
  })

  it('moves the caret into the leading anchor when pressing Home after a leading chip', () => {
    const h = createHarness('<mention key="1">Alice</mention>\u00A0hello')
    const chip = h.editor.querySelector('mention')!
    const before = chip.previousSibling as Text
    const after = chip.nextSibling as Text

    caretIn(after, after.data.length)
    const home = new KeyboardEvent('keydown', { key: 'Home', cancelable: true })
    h.api.onKeydown(home)

    expect(home.defaultPrevented).toBe(true)
    expect(getSelection()!.anchorNode).toBe(before)
    expect(getSelection()!.anchorOffset).toBe(0)
  })

  it('adds a leading anchor when inserting a chip at the start of an empty editor', () => {
    const h = createHarness('')
    const text = document.createTextNode('')
    h.editor.replaceChildren(text)
    caretIn(text, 0)
    typeMentionTrigger(h)

    expect(h.api.insertMention('u1', 'Alice')).toBe(true)
    h.api.closeSuggest()

    const chip = h.editor.querySelector('mention')!
    const before = chip.previousSibling as Text
    const after = chip.nextSibling as Text

    expect(before.nodeType).toBe(Node.TEXT_NODE)
    expect(before.data).toBe(ZWSP)

    caretIn(after, after.data.length)
    const home = new KeyboardEvent('keydown', { key: 'Home', cancelable: true })
    h.api.onKeydown(home)

    expect(home.defaultPrevented).toBe(true)
    expect(getSelection()!.anchorNode).toBe(before)
    expect(getSelection()!.anchorOffset).toBe(0)
  })

  it('removes a leading chip on the first Delete from its leading anchor without leaving ZWSP', () => {
    const h = createHarness('<mention key="1">Alice</mention>\u00A0')
    const chip = h.editor.querySelector('mention')!
    const before = chip.previousSibling as Text

    caretIn(before, 0)
    const del = new KeyboardEvent('keydown', { key: 'Delete', cancelable: true })
    h.api.onKeydown(del)

    expect(del.defaultPrevented).toBe(true)
    expect(h.editor.querySelector('mention')).toBeNull()
    expect(h.editor.querySelector('br')).toBeNull()
    expect(h.editor.childNodes).toHaveLength(1)
    expect(h.editor.textContent).toBe(ZWSP)
    expect(h.model.value).toBe('')
  })

  it('lands before a trailing ZWSP when stepping left into text typed before a chip', () => {
    const h = createHarness('<mention key="1">Alice</mention>\u00A0')
    const chip = h.editor.querySelector('mention')!
    const before = chip.previousSibling as Text
    const after = chip.nextSibling as Text

    // Simulate typing "hi" at offset 0 of the leading anchor
    before.data = `hi${ZWSP}`

    caretIn(after, 1)
    const left = new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true })
    h.api.onKeydown(left)

    expect(left.defaultPrevented).toBe(true)
    expect(getSelection()!.anchorNode).toBe(before)
    expect(getSelection()!.anchorOffset).toBe(2)

    // Delete from right before the trailing ZWSP still deletes the chip on the first press
    const del = new KeyboardEvent('keydown', { key: 'Delete', cancelable: true })
    h.api.onKeydown(del)

    expect(del.defaultPrevented).toBe(true)
    expect(h.editor.querySelector('mention')).toBeNull()
    expect(h.model.value).toBe('hi')
  })

  it('places the caret beside a clicked chip instead of inside it', () => {
    const h = createHarness('<mention key="1">Alice</mention> hello')
    const chip = h.editor.querySelector('mention')!
    const after = chip.nextSibling as Text
    const before = chip.previousSibling as Text

    caretInsideChip(h.editor, 2)
    chip.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 100 }))

    expect(h.clicks).toHaveLength(1)
    expect(getSelection()!.anchorNode).toBe(after)
    expect(getSelection()!.anchorOffset).toBe(2)

    caretInsideChip(h.editor, 2)
    chip.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: -100 }))

    expect(getSelection()!.anchorNode).toBe(before)
    expect(getSelection()!.anchorOffset).toBe(0)
  })

  it('keeps Home inside the current line block when the caret is on an element node', () => {
    const h = createHarness('')
    const line1 = document.createElement('div')
    const line2 = document.createElement('div')
    const chip = document.createElement('mention')
    chip.setAttribute('key', '1')
    chip.textContent = '@Alice'
    line1.append(document.createTextNode(ZWSP), chip, document.createTextNode(`${ZWSP}a`))
    line2.append(document.createTextNode('plain'))
    h.editor.replaceChildren(line1, line2)

    caretIn(line2, 1)
    const home = new KeyboardEvent('keydown', { key: 'Home', cancelable: true })
    h.api.onKeydown(home)

    expect(home.defaultPrevented).toBe(false)
  })
})
