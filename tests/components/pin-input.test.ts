import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import PinInput from '../../src/components/pin-input/index.vue'

describe('pin-input', () => {
  it('renders properly', () => {
    const wrapper = mount(PinInput)

    expect(wrapper.exists()).toBe(true)

    wrapper.unmount()
  })

  it('should render default 4 inputs', () => {
    const wrapper = mount(PinInput)

    const inputs = wrapper.findAll('input')
    expect(inputs.length).toBe(4)

    wrapper.unmount()
  })

  it('should render custom length inputs', () => {
    const wrapper = mount(PinInput, {
      props: {
        length: 6,
      },
    })

    const inputs = wrapper.findAll('input')
    expect(inputs.length).toBe(6)

    wrapper.unmount()
  })

  it('should accept modelValue', () => {
    const wrapper = mount(PinInput, {
      props: {
        modelValue: '1234',
      },
    })

    expect(wrapper.props('modelValue')).toBe('1234')

    wrapper.unmount()
  })

  it('should accept placeholder prop', () => {
    const wrapper = mount(PinInput, {
      props: {
        placeholder: '*',
      },
    })

    expect(wrapper.props('placeholder')).toBe('*')

    wrapper.unmount()
  })

  it('should accept mode prop', () => {
    const wrapper = mount(PinInput, {
      props: {
        mode: 'alphanumeric',
      },
    })

    expect(wrapper.props('mode')).toBe('alphanumeric')

    wrapper.unmount()
  })

  it('should emit complete when the code fills and again when it changes', async () => {
    const wrapper = mount(PinInput, {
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
    const wrapper = mount(PinInput, {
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
    const wrapper = mount(PinInput, {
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

  it('should display invalid state', () => {
    const wrapper = mount(PinInput, {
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
