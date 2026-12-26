import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import CheckboxGroup from '../../src/components/checkbox-group/index.vue'
import Checkbox from '../../src/components/checkbox/index.vue'
import FormItem from '../../src/components/form-item/index.vue'
import Form from '../../src/components/form/index.vue'
import Input from '../../src/components/input/index.vue'
import Segmented from '../../src/components/segmented/index.vue'
import Select from '../../src/components/select/index.vue'

const mounted: { unmount: () => void }[] = []

const track = <T extends { unmount: () => void }>(wrapper: T) => {
  mounted.push(wrapper)

  return wrapper
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

const update = (target: Record<string, any>, key: string) => (value: unknown) => {
  target[key] = String(value)
}

function mountLogin() {
  const model = reactive({ email: '', password: '' })

  const wrapper = track(
    mount(
      defineComponent({
        setup: () => () =>
          h(
            Form,
            { model, id: 'login' },
            {
              default: () => [
                h(
                  FormItem,
                  { name: 'email', label: 'Email', description: 'Work email', required: true },
                  {
                    default: () =>
                      h(Input, {
                        modelValue: model.email,
                        'onUpdate:modelValue': update(model, 'email'),
                        inputAttrs: { autocomplete: 'email' },
                      }),
                  },
                ),
                h(
                  FormItem,
                  { name: 'password', label: 'Password', required: true },
                  {
                    default: () =>
                      h(Input, {
                        modelValue: model.password,
                        password: true,
                        'onUpdate:modelValue': update(model, 'password'),
                      }),
                  },
                ),
              ],
            },
          ),
      }),
    ),
  )

  return wrapper
}

describe('form accessibility', () => {
  it('wires labels, descriptions and required state to the control', () => {
    const wrapper = mountLogin()
    const item = wrapper.findAll('[data-form-item]')[0]
    const label = item.find('label')
    const input = item.find('input')
    const description = item.find('p')
    const describedBy = input.attributes('aria-describedby')!

    expect(label.attributes('for')).toBe(input.attributes('id'))
    expect(item.attributes('role')).toBe('group')
    expect(item.attributes('aria-labelledby')).toBe(label.attributes('id'))
    expect(input.attributes('required')).toBe('')
    expect(describedBy.split(' ')).toContain(description.attributes('id'))
  })

  it('exposes the error as an alert and describes it only while present', async () => {
    const formRef = ref()
    const model = reactive({ password: '' })

    const wrapper = track(
      mount(
        defineComponent({
          setup: () => () =>
            h(
              Form,
              { model, ref: formRef },
              {
                default: () =>
                  h(
                    FormItem,
                    { name: 'password', label: 'Password' },
                    {
                      default: () =>
                        h(Input, {
                          modelValue: model.password,
                          password: true,
                          'onUpdate:modelValue': update(model, 'password'),
                        }),
                    },
                  ),
              },
            ),
        }),
      ),
    )

    ;(formRef.value as any).setErrors([{ name: 'password', message: 'Incorrect' }])
    await nextTick()

    const input = wrapper.find('input')
    const error = wrapper.find('.pxd-form-item--error')

    expect(input.attributes('aria-invalid')).toBe('true')
    expect(error.attributes('role')).toBe('alert')
    expect(input.attributes('aria-describedby')).toContain(error.attributes('id'))

    ;(formRef.value as any).clearErrors()
    await nextTick()

    expect(wrapper.find('.pxd-form-item--error').exists()).toBe(false)
    expect(input.attributes('aria-describedby')).toBeUndefined()
  })

  it('names a select trigger and group controls through the item label', () => {
    const model = reactive({ role: 'user', channels: ['email'], notifications: 'on' })
    const roles = [
      { label: 'Admin', value: 'admin' },
      { label: 'User', value: 'user' },
    ]
    const channels = [
      { label: 'Email', value: 'email' },
      { label: 'SMS', value: 'sms' },
    ]
    const notifications = [
      { label: 'Off', value: 'off' },
      { label: 'On', value: 'on' },
    ]

    const wrapper = track(
      mount(
        defineComponent({
          setup: () => () =>
            h(
              Form,
              { model },
              {
                default: () => [
                  h(
                    FormItem,
                    { name: 'role', label: 'Role', required: true },
                    { default: () => h(Select, { modelValue: model.role, options: roles }) },
                  ),
                  h(
                    FormItem,
                    { name: 'channels', label: 'Channels', description: 'Delivery' },
                    {
                      default: () =>
                        h(CheckboxGroup, {
                          modelValue: model.channels,
                          options: channels,
                          'onUpdate:model-value': (value: unknown) => {
                            model.channels = value as string[]
                          },
                        }),
                    },
                  ),
                  h(
                    FormItem,
                    { name: 'notifications', label: 'Notifications', required: true },
                    {
                      default: () =>
                        h(Segmented, {
                          modelValue: model.notifications,
                          options: notifications,
                          'onUpdate:model-value': (value: unknown) => {
                            model.notifications = String(value)
                          },
                        }),
                    },
                  ),
                ],
              },
            ),
        }),
      ),
    )

    const items = wrapper.findAll('[data-form-item]')
    const roleItem = items[0]
    const roleLabel = roleItem.find('label')
    const trigger = roleItem.find('.pxd-button')
    const labelledBy = trigger.attributes('aria-labelledby')!.split(' ')

    expect(trigger.attributes('aria-required')).toBe('true')
    expect(labelledBy[0]).toBe(roleLabel.attributes('id'))
    expect(wrapper.find(`[id="${labelledBy[1]}"]`).text()).toContain('User')

    const channelsItem = items[1]
    const channelsLabel = channelsItem.find('label')
    const group = channelsItem.find('[data-checkbox-group]')

    expect(group.attributes('aria-labelledby')).toBe(channelsLabel.attributes('id'))
    expect(group.attributes('aria-describedby')).toBe(channelsItem.find('p').attributes('id'))

    const segmentedItem = items[2]
    const segmentedLabel = segmentedItem.find('label')
    const segmented = segmentedItem.find('[data-segmented]')

    expect(segmented.attributes('aria-labelledby')).toBe(segmentedLabel.attributes('id'))
    expect(segmented.attributes('aria-required')).toBe('true')
  })

  it('focuses the first invalid control on submit', async () => {
    const model = reactive({ email: '', name: '' })

    const wrapper = track(
      mount(
        defineComponent({
          setup: () => () =>
            h(
              Form,
              {
                model,
                validate: () => [{ name: 'email', message: 'Required' }],
              },
              {
                default: () => [
                  h(
                    FormItem,
                    { name: 'email', label: 'Email' },
                    {
                      default: () =>
                        h(Input, {
                          modelValue: model.email,
                          'onUpdate:modelValue': update(model, 'email'),
                        }),
                    },
                  ),
                  h(
                    FormItem,
                    { name: 'name', label: 'Name' },
                    {
                      default: () =>
                        h(Input, {
                          modelValue: model.name,
                          'onUpdate:modelValue': update(model, 'name'),
                        }),
                    },
                  ),
                ],
              },
            ),
        }),
        { attachTo: document.body },
      ),
    )

    await wrapper.find('form').trigger('submit')
    await flushPromises()
    await nextTick()

    expect(document.activeElement).toBe(wrapper.findAll('input')[0].element)
  })

  it('gives the item id to a single control when several controls share an item', () => {
    const model = reactive({ first: '', second: '' })

    const wrapper = track(
      mount(
        defineComponent({
          setup: () => () =>
            h(
              Form,
              { model, id: 'duo' },
              {
                default: () =>
                  h(
                    FormItem,
                    { name: 'first', label: 'Both' },
                    {
                      default: () => [
                        h(Input, {
                          modelValue: model.first,
                          'onUpdate:modelValue': update(model, 'first'),
                        }),
                        h(Input, {
                          modelValue: model.second,
                          'onUpdate:modelValue': update(model, 'second'),
                        }),
                      ],
                    },
                  ),
              },
            ),
        }),
      ),
    )

    const inputs = wrapper.findAll('input')
    const ids = inputs.map((input) => input.attributes('id'))
    const allIds = wrapper.findAll('[id]').map((el) => el.attributes('id'))

    expect(ids[0]).toBe('duo-first')
    expect(ids[1]).toBeTruthy()
    expect(ids[1]).not.toBe(ids[0])
    expect(new Set(allIds).size).toBe(allIds.length)
  })

  it('inherits form disabled, readonly and size without a form item', () => {
    const model = reactive({ email: '', agree: false })

    const wrapper = track(
      mount(
        defineComponent({
          setup: () => () =>
            h(
              Form,
              { model, disabled: true, readonly: true, size: 'lg' },
              {
                default: () => [
                  h(Input, {
                    modelValue: model.email,
                    'onUpdate:modelValue': update(model, 'email'),
                  }),
                  h(Checkbox, {
                    modelValue: model.agree,
                    'onUpdate:modelValue': update(model, 'agree'),
                  }),
                ],
              },
            ),
        }),
      ),
    )

    const field = wrapper.find('.pxd-input')
    const textInput = field.find('input')
    const checkbox = wrapper.find('[data-checkbox]')

    expect(field.classes()).toContain('h-10')
    expect(textInput.attributes('disabled')).toBeDefined()
    expect(textInput.attributes('readonly')).toBeDefined()
    expect(checkbox.attributes('data-disabled')).toBe('true')
    expect(checkbox.attributes('data-readonly')).toBe('true')
  })

  it('marks the form busy while an app-owned save is pending', () => {
    const model = reactive({ email: '' })
    const wrapper = track(
      mount(Form, {
        props: { model, pending: true },
      }),
    )

    expect(wrapper.find('form').attributes('aria-busy')).toBe('true')
  })
})
