import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import Progress from '../../src/components/progress/index.vue'

describe('progress', () => {
  it('renders properly', () => {
    const wrapper = mount(Progress, {
      props: {
        modelValue: 30,
        max: 80,
        min: 20,
      },
    })

    const bar = wrapper.find('progress')

    expect(bar.attributes('max')).toBe('100')
    expect(Number(bar.attributes('value'))).toBeCloseTo(100 / 6)

    wrapper.unmount()
  })

  it('should render an indeterminate bar when no value is given', () => {
    const wrapper = mount(Progress)

    const bar = wrapper.find('progress')

    expect(bar.attributes('max')).toBe('100')
    expect(bar.attributes('value')).toBeUndefined()
    expect(bar.attributes('aria-valuenow')).toBeUndefined()
    expect(bar.attributes('data-indeterminate')).toBe('true')
    expect(wrapper.attributes('data-indeterminate')).toBe('true')

    wrapper.unmount()
  })

  it('should treat null as indeterminate and zero as determinate', () => {
    const empty = mount(Progress, { props: { modelValue: null } })

    expect(empty.find('progress').attributes('value')).toBeUndefined()
    empty.unmount()

    const zero = mount(Progress, { props: { modelValue: 0 } })

    expect(zero.find('progress').attributes('value')).toBe('0')
    expect(zero.find('progress').attributes('data-indeterminate')).toBeUndefined()
    zero.unmount()
  })

  it('should not show a numeric label while indeterminate', () => {
    const wrapper = mount(Progress, {
      props: {
        showLabel: true,
      },
    })

    expect(wrapper.find('span').exists()).toBe(false)

    wrapper.unmount()
  })

  it('should project min and max onto the native value', () => {
    const wrapper = mount(Progress, {
      props: {
        modelValue: 30,
        min: 20,
        max: 80,
      },
    })

    // (30 - 20) / (80 - 20) = 1/6
    expect(Number(wrapper.find('progress').attributes('value'))).toBeCloseTo(100 / 6)

    wrapper.unmount()
  })

  it('should render an empty bar at the min value', () => {
    const wrapper = mount(Progress, {
      props: {
        modelValue: 20,
        min: 20,
        max: 80,
      },
    })

    expect(wrapper.find('progress').attributes('value')).toBe('0')

    wrapper.unmount()
  })

  it('should fill the whole bar at the max value', () => {
    const wrapper = mount(Progress, {
      props: {
        modelValue: 80,
        min: 20,
        max: 80,
      },
    })

    expect(wrapper.find('progress').attributes('value')).toBe('100')

    wrapper.unmount()
  })

  it('should pick the color threshold from the default 0-100 range', () => {
    const colors = { 0: 'rgb(1, 1, 1)', 50: 'rgb(2, 2, 2)', 100: 'rgb(3, 3, 3)' }

    const at50 = mount(Progress, { props: { modelValue: 50, colors } })
    expect(at50.find('.pxd-progress-bar').attributes('style')).toContain(
      '--progress-fill: rgb(2, 2, 2)',
    )
    at50.unmount()

    const at100 = mount(Progress, { props: { modelValue: 100, colors } })
    expect(at100.find('.pxd-progress-bar').attributes('style')).toContain(
      '--progress-fill: rgb(3, 3, 3)',
    )
    at100.unmount()
  })

  it('should resolve color thresholds against the range, not the absolute value', () => {
    const colors = { 0: 'rgb(1, 1, 1)', 50: 'rgb(2, 2, 2)', 100: 'rgb(3, 3, 3)' }

    const atMin = mount(Progress, { props: { modelValue: 20, min: 20, max: 100, colors } })
    expect(atMin.find('.pxd-progress-bar').attributes('style')).toContain(
      '--progress-fill: rgb(1, 1, 1)',
    )
    atMin.unmount()

    const atMid = mount(Progress, { props: { modelValue: 60, min: 20, max: 100, colors } })
    expect(atMid.find('.pxd-progress-bar').attributes('style')).toContain(
      '--progress-fill: rgb(2, 2, 2)',
    )
    atMid.unmount()

    const atMax = mount(Progress, { props: { modelValue: 100, min: 20, max: 100, colors } })
    expect(atMax.find('.pxd-progress-bar').attributes('style')).toContain(
      '--progress-fill: rgb(3, 3, 3)',
    )
    atMax.unmount()
  })

  it('should update the native value when modelValue changes', async () => {
    const wrapper = mount(Progress, {
      props: {
        modelValue: 10,
      },
    })

    await wrapper.setProps({ modelValue: 70 })

    expect(wrapper.find('progress').attributes('value')).toBe('70')

    wrapper.unmount()
  })

  it('should render the current value as label when showLabel is true', () => {
    const wrapper = mount(Progress, {
      props: {
        modelValue: 30,
        showLabel: true,
      },
    })

    expect(wrapper.find('span').text()).toBe('30')

    wrapper.unmount()
  })

  it('should fall back to the current value when label is empty', () => {
    const wrapper = mount(Progress, {
      props: {
        modelValue: 30,
        label: '',
        showLabel: true,
      },
    })

    expect(wrapper.find('span').text()).toBe('30')

    wrapper.unmount()
  })

  it('should prefer the default slot over the label', () => {
    const wrapper = mount(Progress, {
      props: {
        modelValue: 30,
        showLabel: true,
      },
      slots: {
        default: 'Custom',
      },
    })

    expect(wrapper.find('span').text()).toBe('Custom')

    wrapper.unmount()
  })

  it('should pick the bar color from colors thresholds', () => {
    const wrapper = mount(Progress, {
      props: {
        modelValue: 30,
        colors: { 0: 'red', 50: 'green' },
      },
    })

    expect(wrapper.find('.pxd-progress-bar').attributes('style')).toContain('--progress-fill: red')

    wrapper.unmount()
  })

  it('should expose the variant as a data attribute', () => {
    const wrapper = mount(Progress, {
      props: {
        variant: 'error',
      },
    })

    expect(wrapper.attributes('data-variant')).toBe('error')

    wrapper.unmount()
  })

  it('should forward aria attributes to the native progress and keep the rest on the wrapper', () => {
    const wrapper = mount(Progress, {
      props: {
        modelValue: 40,
      },
      attrs: {
        'aria-label': 'Upload',
        'aria-valuetext': '40 percent',
        'data-testid': 'bar',
      },
    })

    const progress = wrapper.find('progress')

    expect(progress.attributes('aria-label')).toBe('Upload')
    expect(progress.attributes('aria-valuetext')).toBe('40 percent')
    expect(progress.attributes('data-testid')).toBeUndefined()
    expect(wrapper.attributes('data-testid')).toBe('bar')
    expect(wrapper.attributes('aria-label')).toBeUndefined()

    wrapper.unmount()
  })
})
