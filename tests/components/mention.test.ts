import type { MentionTokenMention } from '../../src/components/mention/types'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import { h, nextTick } from 'vue'
import Mention from '../../src/components/mention/index.vue'
import Popover from '../../src/components/popover/index.vue'
import { flushPopover } from '../helpers/flush-popover'

const options = [
  { label: 'Alice', value: '1' },
  { label: 'Bob', value: '2' },
  { label: 'Charlie', value: '3' },
]

function editor() {
  return document.body.querySelector<HTMLElement>('[data-mention-editor] [role="textbox"]')!
}

/** happy-dom has no editing engine: replay what a keystroke leaves behind. */
function typeText(el: HTMLElement, text: string, isTrigger = false) {
  el.textContent = (el.textContent ?? '') + text

  const node = el.firstChild as Text
  const range = document.createRange()
  range.setStart(node, node.data.length)
  range.collapse(true)
  const selection = getSelection()!
  selection.removeAllRanges()
  selection.addRange(range)

  if (isTrigger) {
    el.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'insertText',
        data: text,
        bubbles: true,
        cancelable: true,
      }),
    )
  }

  el.dispatchEvent(new InputEvent('input', { bubbles: true }))
}

function deleteBackward(el: HTMLElement) {
  const text = el.firstChild as Text
  text.data = text.data.slice(0, -1)

  const range = document.createRange()
  range.setStart(text, text.data.length)
  range.collapse(true)
  const selection = getSelection()!
  selection.removeAllRanges()
  selection.addRange(range)

  el.dispatchEvent(
    new InputEvent('beforeinput', {
      inputType: 'deleteContentBackward',
      bubbles: true,
      cancelable: true,
    }),
  )
  el.dispatchEvent(new InputEvent('input', { bubbles: true }))
}

function listLabels(): string[] {
  return [...document.body.querySelectorAll('[data-list-item]')].map((el) => el.textContent ?? '')
}

describe('mention', () => {
  it('renders the model chips', () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { modelValue: 'Hi <mention key="1">Alice</mention>' },
    })

    expect(document.body.querySelector('mention')?.textContent).toBe('@Alice')
    expect(document.body.querySelector('mention')?.getAttribute('title')).toBe('Alice')

    wrapper.unmount()
  })

  it('renders a prefix per chip without changing its label or clipboard data', async () => {
    const modelValue =
      '<mention key="1" data-kind="file">Alice</mention> <mention key="1" trigger="/">review</mention>'
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { modelValue },
      slots: {
        prefix: ({ key, label, trigger, data }: MentionTokenMention) =>
          h('span', `${trigger}:${key}:${label}:${data?.kind ?? '-'}`),
      },
    })
    await nextTick()

    const el = editor()
    const chips = el.querySelectorAll('mention')
    expect(chips[0].textContent).toBe('@:1:Alice:file@Alice')
    expect(chips[1].textContent).toBe('/:1:review:-/review')
    expect(chips[0].querySelector('[data-mention-prefix]')?.getAttribute('aria-hidden')).toBe(
      'true',
    )
    chips[1].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(wrapper.emitted('mention-click')?.[0][0]).toMatchObject({ label: 'review' })

    const range = document.createRange()
    range.selectNodeContents(el)
    getSelection()!.removeAllRanges()
    getSelection()!.addRange(range)
    const clipboardData = new DataTransfer()
    el.dispatchEvent(new ClipboardEvent('copy', { clipboardData, bubbles: true }))
    expect(clipboardData.getData('text/plain')).toBe('@Alice /review')
    expect(clipboardData.getData('text/html')).toBe(`<meta charset="utf-8">${modelValue}`)

    // Typing re-serializes the value, but a surviving chip keeps its mounted prefix.
    const target = chips[0].querySelector('[data-mention-prefix]')
    const trailing = chips[1].nextSibling as Text
    trailing.data += ' hi'
    el.dispatchEvent(new InputEvent('input', { bubbles: true }))
    await nextTick()

    expect(el.querySelector('mention')?.querySelector('[data-mention-prefix]')).toBe(target)
    expect(wrapper.emitted('update:model-value')?.at(-1)?.[0]).toBe(`${modelValue} hi`)

    await wrapper.setProps({ modelValue: '<mention key="1">Bob</mention>' })
    expect(el.querySelector('mention')?.textContent).toBe('@:1:Bob:-@Bob')
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(wrapper.emitted('submit')?.[0]).toEqual(['<mention key="1">Bob</mention>'])
    wrapper.unmount()
  })

  it('carries option metadata through the chip and back on every event', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: {
        options: [{ label: 'code-review', value: 'code-review', data: { type: 'skill' } }],
        triggers: ['/'],
      },
      slots: { prefix: ({ data }: MentionTokenMention) => h('svg', { 'data-icon': data?.type }) },
    })
    wrapper.vm.openSuggest('/')
    await flushPopover()

    document.body.querySelectorAll<HTMLElement>('[data-list-item]')[0]!.click()
    await nextTick()

    const chip = editor().querySelector('mention')!
    expect(chip.getAttribute('data-type')).toBe('skill')
    expect(chip.querySelector('svg')?.getAttribute('data-icon')).toBe('skill')
    expect(wrapper.emitted('select')?.[0]?.[0]).toMatchObject({ data: { type: 'skill' } })
    expect(wrapper.emitted('update:model-value')?.[0]?.[0]).toBe(
      '<mention key="code-review" trigger="/" data-type="skill">code-review</mention> ',
    )

    chip.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(wrapper.emitted('mention-click')?.[0]?.[0]).toMatchObject({ data: { type: 'skill' } })

    const trailing = chip.nextSibling as Text
    const range = document.createRange()
    range.setStart(trailing, 0)
    range.collapse(true)
    getSelection()!.removeAllRanges()
    getSelection()!.addRange(range)
    editor().dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }),
    )
    await nextTick()

    expect(wrapper.emitted('mention-remove')?.[0]?.[0]).toMatchObject({ data: { type: 'skill' } })
    wrapper.unmount()
  })

  it('should keep the panel size stable while filtering', () => {
    const wrapper = mount(Mention, {
      props: { options },
    })

    expect(wrapper.findComponent(Popover).props('shrinkHeight')).toBe(false)
    expect(wrapper.findComponent(Popover).props('shrinkWidth')).toBe(false)

    wrapper.unmount()
  })

  it('emits mention-remove with the value that restores the chip', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { modelValue: 'Hi <mention key="1">Alice</mention>' },
    })

    const text = editor().firstChild as Text
    const range = document.createRange()
    range.setStart(text, text.data.length)
    range.collapse(true)
    const selection = getSelection()!
    selection.removeAllRanges()
    selection.addRange(range)

    editor()!.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'deleteContentForward',
        bubbles: true,
        cancelable: true,
      }),
    )
    await nextTick()

    expect(wrapper.emitted('mention-remove')?.[0]?.[0]).toEqual({
      key: '1',
      label: 'Alice',
      trigger: '@',
      html: 'Hi <mention key="1">Alice</mention>',
    })

    wrapper.unmount()
  })

  it('emits submit with the current html on Enter', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { modelValue: 'Hello' },
    })

    editor()!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )

    expect(wrapper.emitted('submit')?.[0]?.[0]).toBe('Hello')

    wrapper.unmount()
  })

  it('emits select with the option and inserts the chip', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { options },
      slots: { prefix: () => h('svg') },
    })
    wrapper.vm.openSuggest()
    await flushPopover()

    document.body.querySelectorAll<HTMLElement>('[data-list-item]')[0]!.click()
    await nextTick()

    expect(editor().querySelector('mention svg')).not.toBeNull()
    expect(wrapper.emitted('select')?.[0]?.[0]).toMatchObject({
      key: '1',
      label: 'Alice',
      trigger: '@',
      item: { value: '1', label: 'Alice' },
    })
    expect(wrapper.emitted('update:model-value')?.[0]?.[0]).toBe(
      '<mention key="1">Alice</mention> ',
    )

    wrapper.unmount()
  })

  it('skips the chip insertion when beforeInsert returns false', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { options, beforeInsert: () => false },
    })
    wrapper.vm.openSuggest()
    await flushPopover()

    document.body.querySelectorAll<HTMLElement>('[data-list-item]')[0]!.click()
    await nextTick()

    expect(wrapper.emitted('select')).toHaveLength(1)
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('skips the chip insertion when beforeInsert throws', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: {
        options,
        beforeInsert: () => {
          throw new Error('blocked')
        },
      },
    })
    wrapper.vm.openSuggest()
    await flushPopover()

    document.body.querySelectorAll<HTMLElement>('[data-list-item]')[0]!.click()
    await nextTick()

    expect(wrapper.emitted('select')).toHaveLength(1)
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('keeps the suggest pending while an async resolver is in flight', async () => {
    let resolveOptions: (() => void) | null = null
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: {
        options: () =>
          new Promise<typeof options>((resolve) => {
            resolveOptions = () => resolve(options)
          }),
      },
    })
    wrapper.vm.openSuggest()
    await flushPopover()

    expect(document.body.querySelector('[data-list]')?.getAttribute('aria-busy')).toBe('true')

    resolveOptions!()
    await flushPopover()

    expect(document.body.querySelectorAll('[data-list-item]').length).toBe(3)
    expect(document.body.querySelector('[data-list]')?.getAttribute('aria-busy')).toBe('false')

    wrapper.unmount()
  })

  it('filters on every keystroke when filter-debounce is disabled', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: {
        options,
        remoteFilter: (query: string) =>
          options.filter((option) => option.label.toLowerCase().includes(query.toLowerCase())),
        filterDebounce: false,
      },
    })
    wrapper.vm.openSuggest()
    await flushPopover()

    const input = document.body.querySelector<HTMLInputElement>('.pxd-mention--search')!
    input.value = 'bo'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPopover()

    const labels = [...document.body.querySelectorAll('[data-list-item]')].map(
      (el) => el.textContent,
    )
    expect(labels).toEqual(['Bob'])

    wrapper.unmount()
  })

  it('defers the search while filter-debounce is on', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: {
        options,
        remoteFilter: (query: string) =>
          options.filter((option) => option.label.toLowerCase().includes(query.toLowerCase())),
      },
    })
    wrapper.vm.openSuggest()
    await flushPopover()

    const input = document.body.querySelector<HTMLInputElement>('.pxd-mention--search')!
    input.value = 'bo'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()

    expect(input.getAttribute('aria-busy')).toBe('true')
    expect(document.body.querySelectorAll('[data-list-item]').length).toBe(3)

    wrapper.vm.closeSuggest()
    await flushPopover()

    wrapper.unmount()
  })

  it('exposes imperative writes with escaped plain text', async () => {
    const wrapper = mount(Mention, { attachTo: document.body })

    wrapper.vm.setText('a < b & c')
    await nextTick()
    expect(wrapper.emitted('update:model-value')?.at(-1)?.[0]).toBe('a &lt; b &amp; c')

    expect(wrapper.vm.insertMention('review', 'review', '/')).toBe(true)
    await nextTick()
    expect(wrapper.emitted('update:model-value')?.at(-1)?.[0]).toBe(
      'a &lt; b &amp; c<mention key="review" trigger="/">review</mention> ',
    )

    wrapper.vm.clear()
    await nextTick()
    expect(wrapper.emitted('update:model-value')?.at(-1)?.[0]).toBe('')

    wrapper.unmount()
  })

  it('hides the placeholder once whitespace is typed', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { placeholder: 'Type here' },
    })
    expect(wrapper.find('.pxd-mention--editor-placeholder').exists()).toBe(true)

    const el = editor()!
    el.textContent = ' '
    el.dispatchEvent(new InputEvent('input', { bubbles: true }))
    await nextTick()

    expect(wrapper.find('.pxd-mention--editor-placeholder').exists()).toBe(false)

    wrapper.unmount()
  })

  it('should put caller attributes on the editor instead of a wrapper', () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      attrs: { 'aria-label': 'Reply', 'data-test': 'mention', class: 'field-class' },
    })

    const editorRoot = document.body.querySelector<HTMLElement>('[data-mention-editor]')

    expect(editorRoot?.getAttribute('aria-label')).toBe('Reply')
    expect(editorRoot?.getAttribute('data-test')).toBe('mention')
    expect(editorRoot?.classList.contains('field-class')).toBe(true)
    expect(editorRoot?.hasAttribute('data-popover')).toBe(true)
    expect(document.body.querySelector('.pxd-popover')).toBe(editorRoot)

    wrapper.unmount()
  })

  it('reaches the editor through editorClass and editorAttrs', () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { editorClass: 'editor-cls', editorAttrs: { 'data-editor': '1' } },
    })

    const el = editor()!
    expect(el.classList.contains('editor-cls')).toBe(true)
    expect(el.getAttribute('data-editor')).toBe('1')

    wrapper.unmount()
  })

  it('filters from the inline query typed after the trigger', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { options, inlineQuery: true },
    })
    const el = editor()!

    typeText(el, 'Hello ')
    typeText(el, '@', true)
    await flushPopover()

    expect(document.body.querySelector('.pxd-mention--search')).toBeNull()

    typeText(el, 'bo')
    await flushPopover()

    expect(listLabels()).toEqual(['Bob'])

    wrapper.unmount()
  })

  it('shows the empty text from the empty prop', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { options, inlineQuery: true, emptyText: 'Nothing matched.' },
    })
    const el = editor()!

    typeText(el, 'Hello ')
    typeText(el, '@', true)
    await flushPopover()

    typeText(el, 'zzz')
    await flushPopover()

    expect(listLabels()).toEqual([])
    expect(document.body.querySelector('.pxd-list--empty')?.textContent).toBe('Nothing matched.')

    wrapper.unmount()
  })

  it('replaces the whole inline query with the chip on select', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { options, inlineQuery: true },
    })
    const el = editor()!

    typeText(el, 'Hello ')
    typeText(el, '@', true)
    await flushPopover()
    typeText(el, 'ali')
    await flushPopover()

    document.body.querySelectorAll<HTMLElement>('[data-list-item]')[0]!.click()
    await nextTick()

    expect(wrapper.emitted('update:model-value')?.at(-1)?.[0]).toBe(
      'Hello <mention key="1">Alice</mention> ',
    )

    wrapper.unmount()
  })

  it('navigates and activates the list from the editor in inline mode', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { options, inlineQuery: true },
    })
    const el = editor()!

    typeText(el, 'Hello ')
    typeText(el, '@', true)
    await flushPopover()

    el.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    )
    el.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    await nextTick()

    expect(wrapper.emitted('update:model-value')?.at(-1)?.[0]).toBe(
      'Hello <mention key="2">Bob</mention> ',
    )

    wrapper.unmount()
  })

  it('ends the inline query on a space and keeps the typed text', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { options, inlineQuery: true },
    })
    const el = editor()!

    typeText(el, 'Hello ')
    typeText(el, '@', true)
    await flushPopover()
    typeText(el, 'ali')
    await flushPopover()

    typeText(el, ' ')
    await flushPopover()

    expect(wrapper.findComponent(Popover).props('modelValue')).toBe(false)
    expect(el.textContent).toBe('\u200BHello @ali ')

    wrapper.unmount()
  })

  it('closes the inline query when the trigger is deleted before a query is typed', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { options, inlineQuery: true },
    })
    const el = editor()!

    typeText(el, 'Hello ')
    typeText(el, '@', true)
    await flushPopover()

    expect(wrapper.findComponent(Popover).props('modelValue')).toBe(true)

    deleteBackward(el)
    await flushPopover()

    expect(wrapper.findComponent(Popover).props('modelValue')).toBe(false)

    wrapper.unmount()
  })

  it('focuses the editor when openSuggest opens an inline-query popover from outside', async () => {
    const button = document.createElement('button')
    document.body.appendChild(button)
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { options, inlineQuery: true },
    })

    button.focus()
    expect(document.activeElement).toBe(button)

    wrapper.vm.openSuggest('/')
    await flushPopover()

    expect(document.activeElement).toBe(editor())

    button.remove()
    wrapper.unmount()
  })

  it('does not re-render the component while typing plain characters', async () => {
    const wrapper = mount(Mention, {
      attachTo: document.body,
      props: { modelValue: 'Hello', options },
    })
    const el = editor()!
    const internal = (wrapper.vm as unknown as { $: { subTree: unknown } }).$
    const initialSubTree = internal.subTree

    for (const ch of ' world!') {
      typeText(el, ch)
      await nextTick()
    }

    expect(internal.subTree).toBe(initialSubTree)
    expect(wrapper.emitted('update:model-value')?.at(-1)?.[0]).toBe('Hello world!')

    wrapper.unmount()
  })
})
