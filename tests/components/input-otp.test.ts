import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import InputOtp from '../../src/components/input-otp/index.vue'

describe('input-otp', () => {
  it('renders properly', () => {
    const wrapper = mount(InputOtp)

    expect(wrapper.exists()).toBe(true)

    wrapper.unmount()
  })

  it('should render default 4 inputs', () => {
    const wrapper = mount(InputOtp)

    const inputs = wrapper.findAll('input')
    expect(inputs.length).toBe(4)

    wrapper.unmount()
  })

  it('should render custom length inputs', () => {
    const wrapper = mount(InputOtp, {
      props: {
        length: 6,
      },
    })

    const inputs = wrapper.findAll('input')
    expect(inputs.length).toBe(6)

    wrapper.unmount()
  })

  it('should accept modelValue', () => {
    const wrapper = mount(InputOtp, {
      props: {
        modelValue: '1234',
      },
    })

    expect(wrapper.props('modelValue')).toBe('1234')

    wrapper.unmount()
  })

  it('should leave boxes without a placeholder by default', () => {
    const wrapper = mount(InputOtp)

    expect(wrapper.find('input').attributes('placeholder') ?? '').toBe('')

    wrapper.unmount()
  })

  it('should accept placeholder prop', () => {
    const wrapper = mount(InputOtp, {
      props: {
        placeholder: '*',
      },
    })

    expect(wrapper.props('placeholder')).toBe('*')

    wrapper.unmount()
  })

  it('should accept mode prop', () => {
    const wrapper = mount(InputOtp, {
      props: {
        mode: 'alphanumeric',
      },
    })

    expect(wrapper.props('mode')).toBe('alphanumeric')

    wrapper.unmount()
  })

  it('should emit complete when the code fills and again when it changes', async () => {
    const wrapper = mount(InputOtp, {
      props: {
        length: 4,
      },
    })

    const inputs = wrapper.findAll('input')

    for (const [index, character] of ['1', '2', '3', '4'].entries()) {
      inputs[index]!.element.dispatchEvent(
        new InputEvent('beforeinput', {
          inputType: 'insertText',
          data: character,
          bubbles: true,
          cancelable: true,
        }),
      )
      await wrapper.vm.$nextTick()
    }

    expect(wrapper.emitted('complete')).toEqual([['1234']])

    inputs[0]!.element.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'insertText',
        data: '9',
        bubbles: true,
        cancelable: true,
      }),
    )
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('complete')).toEqual([['1234'], ['9234']])

    wrapper.unmount()
  })

  it('should not emit complete after a box is cleared', async () => {
    const wrapper = mount(InputOtp, {
      props: {
        modelValue: '1234',
      },
    })

    const input = wrapper.findAll('input')[3]!

    input.element.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'deleteContentBackward',
        bubbles: true,
        cancelable: true,
      }),
    )
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('complete')).toBeUndefined()

    wrapper.unmount()
  })

  it('should accept a custom pattern instead of the mode character set', async () => {
    const wrapper = mount(InputOtp, {
      props: {
        mode: 'alphanumeric',
        pattern: '[0-9a-f]',
      },
    })

    const inputs = wrapper.findAll('input')

    inputs[0]!.element.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'insertText',
        data: 'a',
        bubbles: true,
        cancelable: true,
      }),
    )
    await wrapper.vm.$nextTick()

    inputs[1]!.element.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'insertText',
        data: 'z',
        bubbles: true,
        cancelable: true,
      }),
    )
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('update:model-value')).toEqual([['a']])

    wrapper.unmount()
  })

  it('should focus the first empty box when another box is clicked', async () => {
    const wrapper = mount(InputOtp, { attachTo: document.body })
    const inputs = wrapper.findAll('input')
    const last = inputs[3]!.element as HTMLInputElement

    last.focus()
    last.click()
    await wrapper.vm.$nextTick()

    expect(document.activeElement).toBe(inputs[0]!.element)

    wrapper.unmount()
  })

  it('should render and focus a pasted code without v-model', async () => {
    const wrapper = mount(InputOtp, { attachTo: document.body })
    const inputs = wrapper.findAll('input')
    const last = inputs[3]!.element as HTMLInputElement
    const paste = new Event('paste', { bubbles: true, cancelable: true })

    Object.defineProperty(paste, 'clipboardData', { value: { getData: () => '12' } })
    last.dispatchEvent(paste)
    await wrapper.vm.$nextTick()

    expect(inputs.map((input) => (input.element as HTMLInputElement).value)).toEqual([
      '1',
      '2',
      '',
      '',
    ])

    last.focus()
    last.click()
    await wrapper.vm.$nextTick()

    expect(document.activeElement).toBe(inputs[2]!.element)

    wrapper.unmount()
  })

  it('should keep later boxes in place when a middle box is cleared', async () => {
    const wrapper = mount(InputOtp, {
      props: {
        modelValue: '1234',
      },
    })

    const inputs = wrapper.findAll('input')

    inputs[1]!.element.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'deleteContentBackward',
        bubbles: true,
        cancelable: true,
      }),
    )
    await wrapper.vm.$nextTick()

    expect(inputs.map((input) => (input.element as HTMLInputElement).value)).toEqual([
      '1',
      '',
      '3',
      '4',
    ])
    expect(wrapper.emitted('update:model-value')).toEqual([['134']])

    wrapper.unmount()
  })

  it('should submit the current value through a named hidden input', async () => {
    const wrapper = mount(InputOtp, {
      props: {
        name: 'otp',
      },
    })

    const box = wrapper.find('input[data-index="0"]')

    box.element.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'insertText',
        data: '7',
        bubbles: true,
        cancelable: true,
      }),
    )
    await wrapper.vm.$nextTick()

    const hidden = wrapper.find('input[type="hidden"]')

    expect(hidden.attributes('name')).toBe('otp')
    expect((hidden.element as HTMLInputElement).value).toBe('7')

    wrapper.unmount()
  })

  it('should mask filled boxes independently of the mode', async () => {
    const wrapper = mount(InputOtp, {
      props: {
        modelValue: '12ab',
        mode: 'alphanumeric',
        mask: '*',
      },
    })

    expect(
      wrapper.findAll('input').map((input) => (input.element as HTMLInputElement).value),
    ).toEqual(['*', '*', '*', '*'])

    wrapper.unmount()
  })

  it('should strip whitespace from pasted text by default', async () => {
    const wrapper = mount(InputOtp)
    const input = wrapper.find('input[data-index="0"]')
    const paste = new Event('paste', { bubbles: true, cancelable: true })

    Object.defineProperty(paste, 'clipboardData', { value: { getData: () => ' 12 34 ' } })
    input.element.dispatchEvent(paste)
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('complete')).toEqual([['1234']])

    wrapper.unmount()
  })

  it('should allow a custom paste transformer', async () => {
    const wrapper = mount(InputOtp, {
      props: {
        pasteTransformer: (text: string) => text.replace(/-/g, ''),
      },
    })
    const input = wrapper.find('input[data-index="0"]')
    const paste = new Event('paste', { bubbles: true, cancelable: true })

    Object.defineProperty(paste, 'clipboardData', { value: { getData: () => '12-34' } })
    input.element.dispatchEvent(paste)
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('complete')).toEqual([['1234']])

    wrapper.unmount()
  })

  it('should support autofocus and one-time-code autofill hints', () => {
    const wrapper = mount(InputOtp, {
      props: {
        autofocus: true,
      },
    })
    const inputs = wrapper.findAll('input')

    expect(inputs[0]!.attributes('autofocus')).toBeDefined()
    expect(inputs[0]!.attributes('autocomplete')).toBe('one-time-code')
    expect(inputs[1]!.attributes('autofocus')).toBeUndefined()

    wrapper.unmount()
  })

  it('should emit focus and blur when focus enters and leaves the component', async () => {
    const wrapper = mount(InputOtp, { attachTo: document.body })
    const inputs = wrapper.findAll('input')

    inputs[0]!.element.focus()
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('focus')).toHaveLength(1)

    inputs[2]!.element.focus()
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('focus')).toHaveLength(1)

    inputs[2]!.element.blur()
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('blur')).toHaveLength(1)

    wrapper.unmount()
  })

  it('should move focus with Home and End and emit keydown', async () => {
    const wrapper = mount(InputOtp, { attachTo: document.body })
    const inputs = wrapper.findAll('input')

    inputs[2]!.element.focus()
    inputs[2]!.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    await wrapper.vm.$nextTick()

    expect(document.activeElement).toBe(inputs[3]!.element)

    inputs[3]!.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
    await wrapper.vm.$nextTick()

    expect(document.activeElement).toBe(inputs[0]!.element)
    expect(wrapper.emitted('keydown')).toHaveLength(2)

    wrapper.unmount()
  })

  it('should resize cells and keep focus targeting the first empty box when length changes', async () => {
    const wrapper = mount(InputOtp, {
      attachTo: document.body,
      props: { modelValue: '1234', length: 4 },
    })

    await wrapper.setProps({ length: 6 })
    await wrapper.vm.$nextTick()

    let inputs = wrapper.findAll('input[data-index]')

    expect(inputs).toHaveLength(6)
    expect(inputs.map((input) => (input.element as HTMLInputElement).value)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '',
      '',
    ])

    ;(wrapper.vm as unknown as { focus: () => void }).focus()
    expect(document.activeElement).toBe(inputs[4]!.element)

    ;(inputs[1]!.element as HTMLInputElement).click()
    await wrapper.vm.$nextTick()
    expect(document.activeElement).toBe(inputs[4]!.element)

    await wrapper.setProps({ length: 4 })
    await wrapper.vm.$nextTick()

    inputs = wrapper.findAll('input[data-index]')
    expect(inputs).toHaveLength(4)
    expect(inputs.map((input) => (input.element as HTMLInputElement).value)).toEqual([
      '1',
      '2',
      '3',
      '4',
    ])

    wrapper.unmount()
  })

  it('should display invalid state', () => {
    const wrapper = mount(InputOtp, {
      props: {
        invalid: true,
      },
    })
    const boxes = wrapper.findAll('.pxd-input--border')

    expect(boxes.length).toBeGreaterThan(0)
    expect(boxes.every((box) => box.classes().includes('is-error'))).toBe(true)
    expect(
      wrapper.findAll('input').every((input) => input.attributes('aria-invalid') === 'true'),
    ).toBe(true)

    wrapper.unmount()
  })
})
