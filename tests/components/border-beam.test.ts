import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import BorderBeam from '../../src/components/border-beam/index.vue'

describe('border-beam', () => {
  it('renders properly', () => {
    const wrapper = mount(BorderBeam, {
      slots: {
        default: 'Beam content',
      },
    })

    expect(wrapper.classes()).toContain('pxd-border-beam')
    expect(wrapper.text()).toBe('Beam content')
    expect(wrapper.find('.pxd-border-beam--bloom').exists()).toBe(true)

    wrapper.unmount()
  })

  it('should render the default slot', () => {
    const wrapper = mount(BorderBeam, {
      slots: {
        default: 'Slot Content',
      },
    })

    expect(wrapper.text()).toBe('Slot Content')

    wrapper.unmount()
  })

  it('should default animated to true', () => {
    const wrapper = mount(BorderBeam)

    expect(wrapper.attributes('data-variant')).toBe('glow')
    expect(wrapper.attributes('data-animated')).toBe('true')

    wrapper.unmount()
  })

  it('should reflect the line variant on data-variant', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        variant: 'line',
      },
    })

    expect(wrapper.attributes('data-variant')).toBe('line')

    wrapper.unmount()
  })

  it('should reflect the bottom variant on data-variant', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        variant: 'bottom',
      },
    })

    expect(wrapper.attributes('data-variant')).toBe('bottom')

    wrapper.unmount()
  })

  it('should reflect the animated prop on data-animated', async () => {
    const wrapper = mount(BorderBeam, {
      props: {
        animated: false,
      },
    })

    expect(wrapper.attributes('data-animated')).toBe('false')

    await wrapper.setProps({ animated: true })
    expect(wrapper.attributes('data-animated')).toBe('true')

    wrapper.unmount()
  })

  it('should set the strength variable clamped to [0, 1]', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        strength: 0.5,
      },
    })

    expect(wrapper.attributes('style')).toContain('--border-beam-strength: 0.5')

    wrapper.unmount()
  })

  it('should clamp strength above 1 to 1', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        strength: 2,
      },
    })

    expect(wrapper.attributes('style')).toContain('--border-beam-strength: 1')

    wrapper.unmount()
  })

  it('should clamp negative strength to 0', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        strength: -0.5,
      },
    })

    expect(wrapper.attributes('style')).toContain('--border-beam-strength: 0')

    wrapper.unmount()
  })

  it('should not emit gradient variable when color is not set', () => {
    const wrapper = mount(BorderBeam)

    const style = wrapper.attributes('style') ?? ''

    expect(style).not.toContain('--pxd-border-beam-gradient')

    wrapper.unmount()
  })

  it('should build a single-color gradient', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        color: '#ff0000',
      },
    })

    const style = wrapper.attributes('style') ?? ''

    expect(style).toContain(
      '--pxd-border-beam-gradient: linear-gradient(90deg, transparent 0%, #ff0000 22%, #ff0000 78%, transparent 100%)',
    )

    wrapper.unmount()
  })

  it('should distribute colors in array order along the gradient', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        color: ['#ff0000', '#00ff00', '#0000ff'],
      },
    })

    const style = wrapper.attributes('style') ?? ''

    expect(style).toContain(
      '--pxd-border-beam-gradient: linear-gradient(90deg, transparent 0%, #ff0000 18%, #00ff00 51%, #0000ff 84%, transparent 100%)',
    )

    wrapper.unmount()
  })

  it('should not emit gradient variable for an empty color array', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        color: [],
      },
    })

    const style = wrapper.attributes('style') ?? ''

    expect(style).not.toContain('--pxd-border-beam-gradient')

    wrapper.unmount()
  })

  it('should render only the layers needed for each variant', () => {
    const glow = mount(BorderBeam, { props: { variant: 'glow' } })
    expect(glow.find('.pxd-border-beam--glow').exists()).toBe(true)
    expect(glow.find('.pxd-border-beam--stroke').exists()).toBe(true)
    expect(glow.find('.pxd-border-beam--bloom').exists()).toBe(true)
    glow.unmount()

    const line = mount(BorderBeam, { props: { variant: 'line' } })
    expect(line.find('.pxd-border-beam--glow').exists()).toBe(false)
    expect(line.find('.pxd-border-beam--stroke').exists()).toBe(true)
    expect(line.find('.pxd-border-beam--bloom').exists()).toBe(false)
    line.unmount()

    const bottom = mount(BorderBeam, { props: { variant: 'bottom' } })
    expect(bottom.find('.pxd-border-beam--glow').exists()).toBe(false)
    expect(bottom.find('.pxd-border-beam--stroke').exists()).toBe(true)
    expect(bottom.find('.pxd-border-beam--bloom').exists()).toBe(true)
    bottom.unmount()
  })

  it('should pass through attrs to the root element', () => {
    const wrapper = mount(BorderBeam, {
      attrs: {
        class: 'custom-class',
        style: 'width: 120px; height: 80px;',
      },
    })

    expect(wrapper.classes()).toContain('custom-class')
    expect(wrapper.attributes('style')).toContain('width: 120px')

    wrapper.unmount()
  })
})
