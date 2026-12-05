import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import ColorPicker from '../../src/components/color-picker/index.vue'

describe('color-picker', () => {
  it('renders properly', () => {
    const wrapper = mount(ColorPicker)

    expect(wrapper.find('[role="radiogroup"]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('should render default colors', () => {
    const wrapper = mount(ColorPicker)

    const radios = wrapper.findAll('input[type="radio"]')
    expect(radios.length).toBe(5)

    wrapper.unmount()
  })

  it('should render custom colors', () => {
    const wrapper = mount(ColorPicker, {
      props: {
        colors: ['#FF0000', '#00FF00'],
      },
    })

    const radios = wrapper.findAll('input[type="radio"]')
    expect(radios.length).toBe(2)

    wrapper.unmount()
  })

  it('should emit update:model-value on select', async () => {
    const wrapper = mount(ColorPicker)

    const radio = wrapper.find('input[type="radio"]')
    await radio.setValue()

    expect(wrapper.emitted()).toHaveProperty('update:model-value')

    wrapper.unmount()
  })
})
