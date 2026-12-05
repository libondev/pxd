import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import CodeSnippet from '../../src/components/code-snippet/index.vue'

describe('code-snippet', () => {
  it('renders properly', () => {
    const wrapper = mount(CodeSnippet, {
      props: {
        text: 'npm install pxd',
      },
    })

    expect(wrapper.exists()).toBe(true)

    wrapper.unmount()
  })

  it('should render text content via prop', () => {
    const wrapper = mount(CodeSnippet, {
      props: {
        text: 'npm install pxd',
      },
    })

    expect(wrapper.text()).toContain('npm install pxd')

    wrapper.unmount()
  })

  it('should default prompt to "$ "', () => {
    const wrapper = mount(CodeSnippet, {
      props: {
        text: 'npm install pxd',
      },
    })

    expect(wrapper.props('prompt')).toBe('$ ')

    wrapper.unmount()
  })

  it('should accept custom prompt', () => {
    const wrapper = mount(CodeSnippet, {
      props: {
        text: 'npm install pxd',
        prompt: '> ',
      },
    })

    expect(wrapper.props('prompt')).toBe('> ')

    wrapper.unmount()
  })

  it('should default variant to default', () => {
    const wrapper = mount(CodeSnippet, {
      props: {
        text: 'npm install pxd',
      },
    })

    expect(wrapper.props('variant')).toBe('default')

    wrapper.unmount()
  })
})
