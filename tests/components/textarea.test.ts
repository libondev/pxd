import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import { defineComponent, h, reactive, ref } from 'vue'
import Textarea from '../../src/components/textarea/index.vue'

function mountAutosize(props: Record<string, unknown> = {}) {
  const value = ref<string | number>('')
  const options = reactive({ autosize: true, ...props })
  const wrapper = mount(
    defineComponent({
      setup: () => () =>
        h(Textarea, {
          ...options,
          modelValue: value.value,
          'onUpdate:model-value': (next: string | number) => {
            value.value = next
          },
        }),
    }),
  )

  return { wrapper, value, options }
}

describe('textarea', () => {
  it('should pass required to the native field', () => {
    const wrapper = mount(Textarea, {
      props: {
        modelValue: '',
        required: true,
      },
    })

    expect(wrapper.find('textarea').attributes('required')).toBeDefined()

    wrapper.unmount()
  })

  it('renders properly', async () => {
    const wrapper = mount(Textarea, {
      props: {
        modelValue: 'test',
      },
    })

    const textarea = wrapper.find('textarea')
    expect(textarea.exists()).toBe(true)

    expect(textarea.element.value).toBe('test')

    await textarea.setValue('test2')

    await wrapper.vm.$nextTick()

    expect(textarea.element.value).toBe('test2')

    expect(wrapper.emitted('update:model-value')).toBeTruthy()
    expect(wrapper.emitted('update:model-value')![0]).toEqual(['test2'])

    wrapper.unmount()
  })
  it('should display invalid state', async () => {
    const wrapper = mount(Textarea, {
      props: {
        invalid: true,
      },
    })

    const classes = wrapper.classes()
    expect(classes.includes('is-error')).toBe(true)
    expect(wrapper.find('textarea').attributes('aria-invalid')).toBe('true')

    wrapper.unmount()
  })
  it('should display word limit with maxLength', async () => {
    const wrapper = mount(Textarea, {
      props: {
        modelValue: 'test',
        maxLength: 100,
        showWordLimit: true,
      },
    })

    const wordLimit = wrapper.find('.pxd-textarea--word-limit')
    expect(wordLimit.exists()).toBe(true)
    expect(wordLimit.text()).toBe('4 / 100')

    wrapper.unmount()
  })
  it('should display word count without maxLength', async () => {
    const wrapper = mount(Textarea, {
      props: {
        modelValue: 'test',
        showWordLimit: true,
      },
    })

    const wordLimit = wrapper.find('.pxd-textarea--word-limit')
    expect(wordLimit.exists()).toBe(true)
    expect(wordLimit.text()).toBe('4')

    wrapper.unmount()
  })
  it('should update word count on input', async () => {
    const wrapper = mount(Textarea, {
      props: {
        modelValue: 'test',
        maxLength: 100,
        showWordLimit: true,
      },
    })

    await wrapper.setProps({ modelValue: 'hello world' })
    await wrapper.vm.$nextTick()

    const wordLimit = wrapper.find('.pxd-textarea--word-limit')
    expect(wordLimit.text()).toBe('11 / 100')

    wrapper.unmount()
  })
  it('should not apply maxLength while composing', async () => {
    const wrapper = mount(Textarea, {
      props: {
        maxLength: 3,
      },
    })

    const textarea = wrapper.find('textarea')
    expect(textarea.attributes('maxlength')).toBe('3')

    await textarea.trigger('compositionstart')
    expect(textarea.attributes('maxlength')).toBeUndefined()

    await textarea.trigger('compositionend')
    expect(textarea.attributes('maxlength')).toBe('3')

    wrapper.unmount()
  })
  it('should keep overflow value after composing by default', async () => {
    const wrapper = mount(Textarea, {
      props: {
        maxLength: 3,
      },
    })

    const textarea = wrapper.find('textarea')
    textarea.element.value = 'test'

    await textarea.trigger('compositionend')

    expect(textarea.element.value).toBe('test')
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })
  it('should trim overflow value after composing when trimOverflow is true', async () => {
    const wrapper = mount(Textarea, {
      props: {
        maxLength: 3,
        trimOverflow: true,
      },
    })

    const textarea = wrapper.find('textarea')
    textarea.element.value = 'test'

    await textarea.trigger('compositionend')

    expect(textarea.element.value).toBe('tes')
    expect(wrapper.emitted('update:model-value')![0]).toEqual(['tes'])

    wrapper.unmount()
  })
  it('should grow with its content when autosize is enabled', async () => {
    const { wrapper } = mountAutosize()
    const textarea = wrapper.find('textarea')
    const element = textarea.element as HTMLTextAreaElement
    let scrollHeight = 40

    Object.defineProperty(element, 'scrollHeight', {
      configurable: true,
      get: () => scrollHeight,
    })

    await textarea.setValue('one line')
    await wrapper.vm.$nextTick()

    expect(element.style.height).toBe('40px')
    expect(element.style.overflowY).toBe('hidden')

    scrollHeight = 100
    await textarea.setValue('one line\ntwo lines\nthree lines')
    await wrapper.vm.$nextTick()

    expect(element.style.height).toBe('100px')

    wrapper.unmount()
  })
  it('should apply row bounds when autosize is enabled', async () => {
    const { wrapper } = mountAutosize({ minRows: 2, maxRows: 4 })
    const element = wrapper.find('textarea').element as HTMLTextAreaElement

    expect(element.style.minHeight).toBe('calc(2lh + var(--input-bp) * 2)')
    expect(element.style.maxHeight).toBe('calc(4lh + var(--input-bp) * 2)')
    expect(element.style.overflowY).toBe('auto')

    wrapper.unmount()
  })
  it('should fall back to rows for the autosize minimum', async () => {
    const { wrapper } = mountAutosize({ rows: 3 })
    const element = wrapper.find('textarea').element as HTMLTextAreaElement

    expect(element.style.minHeight).toBe('calc(3lh + var(--input-bp) * 2)')

    wrapper.unmount()
  })
  it('should reserve the outside word limit padding for the autosize rows', async () => {
    const { wrapper } = mountAutosize({
      minRows: 2,
      showWordLimit: true,
      wordLimitPosition: 'outside',
    })
    const element = wrapper.find('textarea').element as HTMLTextAreaElement

    expect(element.style.minHeight).toBe(
      'calc(2lh + var(--input-bp) + 1.75rem)',
    )

    wrapper.unmount()
  })
  it('should clear autosize styles when autosize is disabled', async () => {
    const { wrapper, options } = mountAutosize({ minRows: 2, maxRows: 4 })
    const element = wrapper.find('textarea').element as HTMLTextAreaElement

    expect(element.style.minHeight).not.toBe('')

    options.autosize = false
    await wrapper.vm.$nextTick()

    expect(element.style.height).toBe('')
    expect(element.style.minHeight).toBe('')
    expect(element.style.maxHeight).toBe('')
    expect(element.style.overflowY).toBe('')

    wrapper.unmount()
  })
})
