import { type computePosition, autoUpdate, hide } from '@floating-ui/dom'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, h, ref } from 'vue'
import Overlay from '../../src/components/overlay/index.vue'
import Popover from '../../src/components/popover/index.vue'
import { LAYER_Z_INDEX_BASE } from '../../src/constants/layer'

const mocks = vi.hoisted(() => ({
  // The reveal converges over a few passes; every pass has to agree on the same result.
  computePosition: vi.fn<typeof computePosition>(async () => ({
    x: 42,
    y: 64,
    placement: 'bottom',
    strategy: 'absolute',
    middlewareData: {},
  })),
}))

vi.mock('@floating-ui/dom', () => ({
  arrow: vi.fn(() => ({ name: 'arrow' })),
  autoUpdate: vi.fn(() => vi.fn()),
  computePosition: mocks.computePosition,
  flip: vi.fn(() => ({ name: 'flip' })),
  hide: vi.fn(() => ({ name: 'hide' })),
  shift: vi.fn(() => ({ name: 'shift' })),
  size: vi.fn((options) => ({ name: 'size', ...options })),
}))

async function flush() {
  await new Promise((resolve) => setTimeout(resolve, 0))
  await new Promise(requestAnimationFrame)
  await new Promise(requestAnimationFrame)
  await Promise.resolve()
}

function getBodyText(selector: string) {
  return Array.from(document.body.querySelectorAll(selector)).at(-1)?.textContent
}

describe('popover', () => {
  afterEach(() => {
    mocks.computePosition.mockClear()
    document.body.innerHTML = ''
  })

  it('renders properly', () => {
    const wrapper = mount(Popover, {
      slots: {
        default: '<button>Trigger</button>',
      },
    })

    expect(wrapper.exists()).toBe(true)

    wrapper.unmount()
  })

  it('should mount the overlay only once the content is rendered', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click' },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    expect(wrapper.findComponent(Overlay).exists()).toBe(false)

    await wrapper.find('.pxd-popover').trigger('click')
    await flush()

    expect(wrapper.findComponent(Overlay).exists()).toBe(true)

    wrapper.unmount()
  })

  it('should wait for the initial position before revealing the wrapper', async () => {
    let resolvePosition: ((value: Awaited<ReturnType<typeof computePosition>>) => void) | undefined

    mocks.computePosition.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePosition = resolve
        }),
    )

    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click' },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('button').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    await Promise.resolve()

    const floating = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')

    expect(floating).not.toBeNull()
    expect(floating?.dataset.visible).toBe('false')

    resolvePosition?.({
      x: 42,
      y: 64,
      placement: 'bottom',
      strategy: 'absolute',
      middlewareData: {},
    })
    await flush()

    expect(floating?.dataset.visible).toBe('true')
    expect(floating?.style.transform).toBe('translate(42px, 64px)')

    wrapper.unmount()
  })

  it('should update the position as soon as autoUpdate reports a change', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click' },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('button').trigger('click')
    await flush()

    const update = vi.mocked(autoUpdate).mock.calls.at(-1)?.[2]
    mocks.computePosition.mockClear()
    update?.()

    expect(mocks.computePosition).toHaveBeenCalledTimes(1)

    wrapper.unmount()
  })

  it('should cap the height to the available space', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click', position: 'top' },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('button').trigger('click')
    await flush()

    const [, , options] = mocks.computePosition.mock.calls.at(-1)!
    const middleware = options?.middleware ?? []
    const names = middleware.map((entry) => entry && entry.name)

    expect(names).toContain('flip')
    expect(names).toContain('size')

    const floating = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!
    const sizeMiddleware = middleware.find(
      (entry) => entry && entry.name === 'size',
    ) as unknown as {
      apply: (args: { availableHeight: number; elements: { floating: HTMLElement } }) => void
    }

    sizeMiddleware.apply({ availableHeight: 240, elements: { floating } })

    expect(floating.style.getPropertyValue('--popover-available-height')).toBe('240px')

    wrapper.unmount()
  })

  it('should pass the max height to the wrapper', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click', maxHeight: 240 },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('button').trigger('click')
    await flush()

    const floating = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!

    expect(floating.style.getPropertyValue('--popover-max-height')).toBe('240px')

    wrapper.unmount()
  })

  it('should pass the offset to the wrapper', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click', offset: 30 },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('button').trigger('click')
    await flush()

    const floating = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!

    expect(floating.style.getPropertyValue('--popover-offset')).toBe('30')

    wrapper.unmount()
  })

  it('should anchor the panel when the layout is left to auto', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click' },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('button').trigger('click')
    await flush()

    const floating = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!

    expect(floating.dataset.layout).toBe('anchored')
    expect(wrapper.findComponent(Overlay).props('lockScrollOnVisible')).toBe(false)

    wrapper.unmount()
  })

  it('should lay the panel out as a sheet when the layout asks for one', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click', layout: 'sheet' },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('button').trigger('click')
    await flush()

    const floating = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!

    expect(floating.dataset.layout).toBe('sheet')
    expect(
      floating.querySelector('.pxd-popover--container')?.getAttribute('data-transition-type'),
    ).toBe('fade-slide')
    expect(wrapper.findComponent(Overlay).props('lockScrollOnVisible')).toBe(true)

    wrapper.unmount()
  })

  it('should announce the panel as a modal dialog only for the sheet layout', async () => {
    const anchored = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click' },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await anchored.find('button').trigger('click')
    await flush()

    const panel = () => document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!

    expect(panel().getAttribute('role')).toBe('dialog')
    expect(panel().hasAttribute('aria-modal')).toBe(false)

    anchored.unmount()

    const sheet = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click', layout: 'sheet' },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await sheet.find('button').trigger('click')
    await flush()

    expect(panel().getAttribute('aria-modal')).toBe('true')

    sheet.unmount()
  })

  it.each(['Height', 'Width'] as const)(
    'should let %s grow without shrinking until reopened',
    async (axis) => {
      const wrapper = mount(Popover, {
        attachTo: document.body,
        props: { trigger: 'click', [`shrink${axis}`]: false },
        slots: {
          default: '<button>Trigger</button>',
          content: '<span>Content</span>',
        },
      })

      const button = wrapper.find('button')
      await button.trigger('click')
      await flush()

      const floating = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!
      const min = `min${axis}` as const
      const fixed = axis === 'Height' ? 'height' : 'width'
      const vm = wrapper.vm as unknown as { update: () => void }

      for (const [size, expected] of [
        [80, 80],
        [240, 240],
        [100, 240],
      ]) {
        Object.defineProperty(floating, `offset${axis}`, { configurable: true, value: size })
        vm.update()
        await flush()

        expect(floating.style[fixed]).toBe('')
        expect(floating.style[min]).toContain(`${expected}px`)
      }

      await button.trigger('click')
      await flush()
      await button.trigger('click')
      await flush()

      const reopened = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!
      expect(reopened.style[min]).not.toContain('240px')

      wrapper.unmount()
    },
  )

  it('should allow both dimensions to shrink by default', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click' },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('button').trigger('click')
    await flush()

    const floating = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!
    Object.defineProperty(floating, 'offsetWidth', { configurable: true, value: 320 })
    Object.defineProperty(floating, 'offsetHeight', { configurable: true, value: 240 })

    ;(wrapper.vm as unknown as { update: () => void }).update()
    await flush()

    expect(floating.style.minWidth).toBe('')
    expect(floating.style.minHeight).toBe('')

    wrapper.unmount()
  })

  it('should default position to bottom', () => {
    const wrapper = mount(Popover, {
      slots: {
        default: '<button>Trigger</button>',
      },
    })

    expect(wrapper.props('position')).toBe('bottom')

    wrapper.unmount()
  })

  it('should accept custom trigger prop', () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: ['click'],
      },
      slots: {
        default: '<button>Trigger</button>',
      },
    })

    expect(wrapper.props('trigger')).toEqual(['click'])

    wrapper.unmount()
  })

  it('should receive trigger clicks that a nested handler stops', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'click',
        triggerSelector: '[data-trigger]',
      },
      slots: {
        default: () =>
          h(
            'button',
            {
              'data-trigger': '',
              onClick: (ev: MouseEvent) => ev.stopPropagation(),
            },
            'Trigger',
          ),
      },
    })

    await wrapper.find('[data-trigger]').trigger('click')

    expect(wrapper.emitted('trigger-click')).toHaveLength(1)

    wrapper.unmount()
  })

  it('should leave clicks to a nested popover', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click', triggerSelector: '[data-row]' },
      slots: {
        default: () =>
          h('div', { 'data-row': '' }, [
            h(
              Popover,
              { trigger: 'click', triggerSelector: '[data-inner-trigger]' },
              {
                default: () => h('button', { 'data-inner-trigger': '' }, 'Inner'),
                content: () => h('span', 'Inner content'),
              },
            ),
          ]),
        content: () => h('span', 'Outer content'),
      },
    })

    await wrapper.find('[data-row]').trigger('click')
    await flush()

    expect(wrapper.emitted('trigger-click')).toHaveLength(1)
    expect(getBodyText('.pxd-popover--content')).toBe('Outer content')

    await wrapper.find('[data-inner-trigger]').trigger('click')
    await flush()

    expect(wrapper.emitted('trigger-click')).toHaveLength(1)
    expect(wrapper.emitted('hide')).toHaveLength(1)

    wrapper.unmount()
  })

  it('should show only the nested popover when hovering inside it', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'hover', triggerSelector: '[data-row]' },
      slots: {
        default: () =>
          h('div', { 'data-row': '' }, [
            h('span', 'Row'),
            h(
              Popover,
              { trigger: 'hover', triggerSelector: '[data-inner-trigger]' },
              {
                default: () => h('button', { 'data-inner-trigger': '' }, 'Inner'),
                content: () => h('span', 'Inner content'),
              },
            ),
          ]),
        content: () => h('span', 'Outer content'),
      },
    })

    await wrapper.find('[data-row]').trigger('pointerover')
    await flush()

    expect(wrapper.emitted('show')).toHaveLength(1)

    await wrapper.find('[data-inner-trigger]').trigger('pointerover')
    await flush()

    expect(wrapper.emitted('hide')).toHaveLength(1)
    expect(getBodyText('.pxd-popover--content')).toBe('Inner content')

    wrapper.unmount()
  })

  it('should ignore clicks inside data-popover-ignore', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click' },
      slots: {
        default: () => h('button', { 'data-popover-ignore': '' }, 'Trigger'),
      },
    })

    await wrapper.find('button').trigger('click')

    expect(wrapper.emitted('trigger-click')).toBeUndefined()

    wrapper.unmount()
  })

  it('should not open from an ignored hover trigger', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'hover', triggerSelector: '[data-chip]' },
      slots: {
        default: () => h('button', { 'data-chip': '', 'data-popover-ignore': '' }, 'Ignored'),
        content: () => h('span', 'Content'),
      },
    })

    await wrapper.find('[data-chip]').trigger('pointerover')
    await flush()

    expect(wrapper.emitted('show')).toBeUndefined()

    wrapper.unmount()
  })

  it('should not open from an ignored contextmenu trigger', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'contextmenu', triggerSelector: '[data-chip]' },
      slots: {
        default: () => h('button', { 'data-chip': '', 'data-popover-ignore': '' }, 'Ignored'),
        content: () => h('span', 'Content'),
      },
    })

    await wrapper.find('[data-chip]').trigger('contextmenu')
    await flush()

    expect(wrapper.emitted('show')).toBeUndefined()

    wrapper.unmount()
  })

  it('should let trigger clicks bubble by default', async () => {
    const outer = document.createElement('div')
    const onOuterClick = vi.fn()

    outer.addEventListener('click', onOuterClick)
    document.body.appendChild(outer)

    const wrapper = mount(Popover, {
      attachTo: outer,
      props: {
        trigger: 'click',
      },
      slots: {
        default: '<button>Trigger</button>',
      },
    })

    await wrapper.find('.pxd-popover').trigger('click')

    expect(onOuterClick).toHaveBeenCalledTimes(1)

    wrapper.unmount()
  })

  it('should default showDelay to 0', () => {
    const wrapper = mount(Popover, {
      slots: {
        default: '<button>Trigger</button>',
      },
    })

    expect(wrapper.props('showDelay')).toBe(0)

    wrapper.unmount()
  })

  it('should default closeOnPressEscape to true', () => {
    const wrapper = mount(Popover, {
      slots: {
        default: '<button>Trigger</button>',
      },
    })

    expect(wrapper.props('closeOnPressEscape')).toBe(true)

    wrapper.unmount()
  })

  it('should position click trigger at the clicked point and toggle visibility', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        alignPoint: true,
        trigger: 'click',
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const trigger = wrapper.find('.pxd-popover')

    await trigger.trigger('click', { clientX: 120, clientY: 240 })
    await flush()

    const firstReference = mocks.computePosition.mock.calls.at(-1)?.[0]
    expect(firstReference?.getBoundingClientRect()).toMatchObject({
      x: 120,
      y: 240,
    })

    await trigger.trigger('click', { clientX: 160, clientY: 280 })
    await flush()

    expect(wrapper.emitted('hide')).toHaveLength(1)

    wrapper.unmount()
  })

  it('should update the point on every contextmenu and hide on click', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        alignPoint: true,
        trigger: 'contextmenu',
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const trigger = wrapper.find('button')

    await trigger.trigger('contextmenu', { clientX: 80, clientY: 100 })
    await flush()
    expect(mocks.computePosition.mock.calls.at(-1)?.[0].getBoundingClientRect()).toMatchObject({
      x: 80,
      y: 100,
    })

    await trigger.trigger('contextmenu', { clientX: 180, clientY: 200 })
    await flush()
    expect(mocks.computePosition.mock.calls.at(-1)?.[0].getBoundingClientRect()).toMatchObject({
      x: 180,
      y: 200,
    })
    expect(wrapper.emitted('show')).toHaveLength(1)

    await trigger.trigger('click')
    await flush()
    expect(wrapper.emitted('hide')).toHaveLength(1)

    wrapper.unmount()
  })

  it('should follow the pointer while hovering with alignPoint', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        alignPoint: true,
        trigger: 'hover',
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const trigger = wrapper.find('.pxd-popover')

    await trigger.trigger('pointerover', { clientX: 20, clientY: 30 })
    await flush()
    await trigger.trigger('pointermove', { clientX: 220, clientY: 330 })
    await flush()

    expect(mocks.computePosition.mock.calls.at(-1)?.[0].getBoundingClientRect()).toMatchObject({
      x: 220,
      y: 330,
    })

    await trigger.trigger('pointerout')
    await flush()
    expect(wrapper.emitted('hide')).toHaveLength(1)

    wrapper.unmount()
  })

  it('should anchor the panel to a point handed to show', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'manual',
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const vm = wrapper.vm as unknown as {
      show: (point?: { x: number; y: number }) => Promise<void>
    }

    await vm.show({ x: 100, y: 200 })
    await flush()

    expect(mocks.computePosition.mock.calls.at(-1)?.[0].getBoundingClientRect()).toMatchObject({
      x: 100,
      y: 200,
    })
    expect(document.body.querySelector('.pxd-popover--wrapper')?.getAttribute('data-visible')).toBe(
      'true',
    )

    wrapper.unmount()
  })

  it('should move a shown panel to the next point without reopening it', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'manual',
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const vm = wrapper.vm as unknown as {
      show: (point?: { x: number; y: number }) => Promise<void>
    }

    await vm.show({ x: 100, y: 200 })
    await flush()
    await vm.show({ x: 300, y: 400 })

    expect(mocks.computePosition.mock.calls.at(-1)?.[0].getBoundingClientRect()).toMatchObject({
      x: 300,
      y: 400,
    })
    expect(wrapper.emitted('hide')).toBeUndefined()

    wrapper.unmount()
  })

  it('should drop a point set by show once a trigger element opens the panel', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'click',
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const vm = wrapper.vm as unknown as {
      show: (point?: { x: number; y: number }) => Promise<void>
      hide: (immediate?: boolean) => Promise<void>
    }

    await vm.show({ x: 100, y: 200 })
    await flush()
    await vm.hide(true)
    await flush()

    await wrapper.find('.pxd-popover').trigger('click')
    await flush()

    expect(mocks.computePosition.mock.calls.at(-1)?.[0]).toBe(wrapper.find('.pxd-popover').element)

    wrapper.unmount()
  })

  it('should cancel a pending hide when show is called again', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'manual',
        hideDelay: 30,
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const vm = wrapper.vm as unknown as {
      show: (point?: { x: number; y: number }) => Promise<void>
      hide: (immediate?: boolean) => Promise<void>
    }

    await vm.show({ x: 100, y: 200 })
    await flush()

    void vm.hide()
    await vm.show({ x: 300, y: 400 })

    await new Promise((resolve) => setTimeout(resolve, 60))
    await flush()

    expect(document.body.querySelector('.pxd-popover--wrapper')?.getAttribute('data-visible')).toBe(
      'true',
    )

    wrapper.unmount()
  })

  it('should go back to the trigger element when align-point turns off', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        alignPoint: true,
        trigger: 'hover',
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const trigger = wrapper.find('.pxd-popover')

    await trigger.trigger('pointerover', { clientX: 20, clientY: 30 })
    await flush()

    expect(mocks.computePosition.mock.calls.at(-1)?.[0].getBoundingClientRect()).toMatchObject({
      x: 20,
      y: 30,
    })

    await wrapper.setProps({ alignPoint: false })
    ;(wrapper.vm as unknown as { update: () => void }).update()
    await flush()

    expect(mocks.computePosition.mock.calls.at(-1)?.[0]).toBe(trigger.element)

    wrapper.unmount()
  })

  it('should not close a hover popover from click or contextmenu', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        alignPoint: true,
        trigger: ['hover', 'click', 'contextmenu'],
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const trigger = wrapper.find('button')

    await trigger.trigger('pointerover', { clientX: 20, clientY: 30 })
    await flush()
    await trigger.trigger('click', { clientX: 40, clientY: 50 })
    await trigger.trigger('contextmenu', { clientX: 60, clientY: 70 })
    await flush()

    expect(mocks.computePosition.mock.calls.at(-1)?.[0].getBoundingClientRect()).toMatchObject({
      x: 60,
      y: 70,
    })
    expect(wrapper.emitted('hide')).toBeUndefined()

    wrapper.unmount()
  })

  it('should update content slot props for matched trigger', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'click',
        triggerSelector: '[data-popover-trigger]',
      },
      slots: {
        default: `
          <button data-popover-trigger data-title="First">First</button>
          <button data-popover-trigger data-title="Second">Second</button>
        `,
        content: (params: { activeTrigger: HTMLElement | null; activeTriggerIndex: number }) =>
          h(
            'span',
            { class: 'content' },
            `${params.activeTrigger?.dataset.title}:${params.activeTriggerIndex}`,
          ),
      },
    })

    await wrapper.find('[data-title="Second"]').trigger('click')
    await flush()

    expect(getBodyText('.content')).toBe('Second:1')

    wrapper.unmount()
  })

  it('should move between matched triggers while hovering without hiding', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'hover',
        triggerSelector: '[data-popover-trigger]',
      },
      slots: {
        default: `
          <button data-popover-trigger data-title="First">First</button>
          <button data-popover-trigger data-title="Second">Second</button>
        `,
        content: (params: { activeTrigger: HTMLElement | null }) =>
          h('span', { class: 'content' }, params.activeTrigger?.dataset.title),
      },
    })

    const triggers = wrapper.findAll('[data-popover-trigger]')

    await triggers[0].trigger('pointerover')
    await flush()
    await triggers[1].trigger('pointerover')
    await flush()

    expect(wrapper.emitted('show')).toHaveLength(1)
    expect(wrapper.emitted('hide')).toBeUndefined()
    expect(getBodyText('.content')).toBe('Second')
    expect(mocks.computePosition.mock.calls.at(-1)?.[0]).toBe(triggers[1].element)

    wrapper.unmount()
  })

  it('should hide when the pointer rests in the gap between matched triggers', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'hover',
        triggerSelector: '[data-popover-trigger]',
      },
      slots: {
        default: `
          <button data-popover-trigger data-title="First">First</button>
          <button data-popover-trigger data-title="Second">Second</button>
        `,
        content: '<span>Content</span>',
      },
    })

    const triggers = wrapper.findAll('[data-popover-trigger]')
    const triggerArea = wrapper.find('.pxd-popover').element

    await triggers[0].trigger('pointerover')
    await flush()

    triggers[0].element.dispatchEvent(
      new PointerEvent('pointerout', { relatedTarget: triggerArea, bubbles: true }),
    )

    await new Promise((resolve) => setTimeout(resolve, 50))
    await flush()

    expect(wrapper.emitted('hide')).toHaveLength(1)

    wrapper.unmount()
  })

  it('should keep the popover open when the pointer crosses the gap onto another trigger', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'hover',
        triggerSelector: '[data-popover-trigger]',
      },
      slots: {
        default: `
          <button data-popover-trigger data-title="First">First</button>
          <button data-popover-trigger data-title="Second">Second</button>
        `,
        content: (params: { activeTrigger: HTMLElement | null }) =>
          h('span', { class: 'content' }, params.activeTrigger?.dataset.title),
      },
    })

    const triggers = wrapper.findAll('[data-popover-trigger]')
    const triggerArea = wrapper.find('.pxd-popover').element

    await triggers[0].trigger('pointerover')
    await flush()

    triggers[0].element.dispatchEvent(
      new PointerEvent('pointerout', { relatedTarget: triggerArea, bubbles: true }),
    )
    await triggers[1].trigger('pointerover')

    await new Promise((resolve) => setTimeout(resolve, 50))
    await flush()

    expect(wrapper.emitted('hide')).toBeUndefined()
    expect(getBodyText('.content')).toBe('Second')

    wrapper.unmount()
  })

  it('should hide when clicking the gap between matched triggers', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'click',
        triggerSelector: '[data-popover-trigger]',
      },
      slots: {
        default: `
          <button data-popover-trigger>First</button>
          <button data-popover-trigger>Second</button>
        `,
        content: '<span>Content</span>',
      },
    })

    await wrapper.findAll('[data-popover-trigger]')[0].trigger('click')
    await flush()

    expect(wrapper.emitted('show')).toHaveLength(1)

    await wrapper.find('.pxd-popover').trigger('click')
    await flush()

    expect(wrapper.emitted('hide')).toHaveLength(1)

    wrapper.unmount()
  })

  it('should move between matched triggers without hiding', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'click',
        triggerSelector: '[data-popover-trigger]',
      },
      slots: {
        default: `
          <button data-popover-trigger data-title="First">First</button>
          <button data-popover-trigger data-title="Second">Second</button>
        `,
        content: (params: { activeTrigger: HTMLElement | null }) =>
          h('span', { class: 'content' }, params.activeTrigger?.dataset.title),
      },
    })

    const triggers = wrapper.findAll('[data-popover-trigger]')

    await triggers[0].trigger('click')
    await flush()
    await triggers[1].trigger('click')
    await flush()

    expect(wrapper.emitted('show')).toHaveLength(1)
    expect(wrapper.emitted('hide')).toBeUndefined()
    expect(getBodyText('.content')).toBe('Second')
    expect(mocks.computePosition.mock.calls.at(-1)?.[0]).toBe(triggers[1].element)

    wrapper.unmount()
  })

  it('should sync the min width with the active trigger and respect max width', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'click',
        triggerSelector: '[data-popover-trigger]',
        maxWidth: 200,
        matchWidth: true,
      },
      slots: {
        default: `
          <button data-popover-trigger data-title="First">First</button>
          <button data-popover-trigger data-title="Second">Second</button>
        `,
        content: '<span>Content</span>',
      },
    })

    const firstTrigger = wrapper.find('[data-title="First"]')
    const secondTrigger = wrapper.find('[data-title="Second"]')

    vi.spyOn(firstTrigger.element, 'getBoundingClientRect').mockReturnValue({
      width: 120,
    } as DOMRect)
    vi.spyOn(secondTrigger.element, 'getBoundingClientRect').mockReturnValue({
      width: 280,
    } as DOMRect)

    await firstTrigger.trigger('click')
    await flush()

    const popover = document.body.querySelector('.pxd-popover--wrapper') as HTMLElement
    expect(popover.style.minWidth).toBe('min(120px, 200px)')
    expect(popover.style.getPropertyValue('--popover-trigger-width')).toBe('120px')

    await secondTrigger.trigger('click')
    await flush()

    expect(popover.style.minWidth).toBe('min(280px, 200px)')
    expect(popover.style.getPropertyValue('--popover-trigger-width')).toBe('280px')

    wrapper.unmount()
  })

  it('should not sync the min width by default', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'click',
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const host = wrapper.find('[data-popover]')
    const trigger = wrapper.find('button')

    vi.spyOn(host.element, 'getBoundingClientRect').mockReturnValue({
      width: 120,
    } as DOMRect)
    vi.spyOn(trigger.element, 'getBoundingClientRect').mockReturnValue({
      width: 120,
    } as DOMRect)

    await trigger.trigger('click')
    await flush()

    const popover = document.body.querySelector('.pxd-popover--wrapper') as HTMLElement
    expect(popover.style.minWidth).toBe('')
    expect(popover.style.getPropertyValue('--popover-trigger-width')).toBe('120px')

    wrapper.unmount()
  })

  it('should keep toggle behavior for same matched trigger', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'click',
        triggerSelector: '[data-popover-trigger]',
      },
      slots: {
        default: '<button data-popover-trigger>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const trigger = wrapper.find('[data-popover-trigger]')

    await trigger.trigger('click')
    await flush()
    await trigger.trigger('click')
    await flush()

    expect(wrapper.emitted('show')).toHaveLength(1)
    expect(wrapper.emitted('hide')).toHaveLength(1)

    wrapper.unmount()
  })

  it('should use first matched trigger when opened by model value', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        modelValue: true,
        trigger: 'manual',
        triggerSelector: '[data-popover-trigger]',
      },
      slots: {
        default: `
          <button data-popover-trigger data-title="First">First</button>
          <button data-popover-trigger data-title="Second">Second</button>
        `,
        content: (params: { activeTrigger: HTMLElement | null; activeTriggerIndex: number }) =>
          h(
            'span',
            { class: 'content' },
            `${params.activeTrigger?.dataset.title}:${params.activeTriggerIndex}`,
          ),
      },
    })

    await flush()

    const first = wrapper.find('[data-title="First"]')

    expect(getBodyText('.content')).toBe('First:0')
    expect(mocks.computePosition.mock.calls.at(-1)?.[0]).toBe(first.element)

    wrapper.unmount()
  })

  it('should close on an outside press', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'click',
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('.pxd-popover').trigger('click')
    await flush()

    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await flush()

    expect(wrapper.emitted('outside-click')).toHaveLength(1)
    expect(wrapper.emitted('hide')).toHaveLength(1)

    wrapper.unmount()
  })

  it('should not close when a drag starts inside and releases outside', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'click',
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('.pxd-popover').trigger('click')
    await flush()

    const content = document.body.querySelector('.pxd-popover--content') as HTMLElement

    content.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()

    expect(wrapper.emitted('outside-click')).toBeUndefined()
    expect(wrapper.emitted('hide')).toBeUndefined()

    wrapper.unmount()
  })

  it('should keep the popover open on an outside press when close-on-outside-click is false', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        trigger: 'click',
        closeOnOutsideClick: false,
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('.pxd-popover').trigger('click')
    await flush()

    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await flush()

    expect(wrapper.emitted('outside-click')).toHaveLength(1)
    expect(wrapper.emitted('hide')).toBeUndefined()

    wrapper.unmount()
  })

  it('should emit escape and hide when the overlay reports Escape', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        modelValue: true,
      },
      slots: {
        default: '<button>Trigger</button>',
      },
    })

    await flush()

    const overlay = wrapper.findComponent({ name: 'POverlay' })
    expect(overlay.exists()).toBe(true)

    await overlay.vm.$emit('escape')
    await flush()

    expect(wrapper.emitted('escape')).toHaveLength(1)
    expect(wrapper.emitted('hide')).toHaveLength(1)

    wrapper.unmount()
  })

  it('should not move focus when a hover popover opens', async () => {
    const input = document.createElement('input')

    document.body.appendChild(input)
    input.focus()

    const wrapper = mount(Popover, {
      attachTo: document.body,
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('.pxd-popover').trigger('pointerover')
    await flush()

    expect(document.activeElement).toBe(input)

    wrapper.unmount()
  })

  it('should keep a manual popover open on an outside press', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        modelValue: true,
        trigger: 'manual',
      },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await flush()

    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await flush()

    expect(document.body.querySelector('.pxd-popover--wrapper')?.getAttribute('data-visible')).toBe(
      'true',
    )
    expect(wrapper.emitted('outside-click')).toHaveLength(1)
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('should keep a manual popover open on Escape', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        modelValue: true,
        trigger: 'manual',
      },
      slots: {
        default: '<button>Trigger</button>',
      },
    })

    await flush()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flush()

    expect(document.body.querySelector('.pxd-popover--wrapper')?.getAttribute('data-visible')).toBe(
      'true',
    )
    expect(wrapper.emitted('escape')).toHaveLength(1)
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('should stack a popover opened later above the one already open', async () => {
    const first = mount(Popover, {
      attachTo: document.body,
      props: { modelValue: true, trigger: 'manual' },
      slots: { default: '<button>First</button>', content: '<span>First</span>' },
    })

    await flush()

    const second = mount(Popover, {
      attachTo: document.body,
      props: { modelValue: true, trigger: 'manual' },
      slots: { default: '<button>Second</button>', content: '<span>Second</span>' },
    })

    await flush()

    const indexes = Array.from(
      document.body.querySelectorAll<HTMLElement>('.pxd-popover--wrapper'),
    ).map((panel) => Number(panel.style.getPropertyValue('--popover-index')))

    expect(indexes).toHaveLength(2)
    expect(indexes[0]).toBeGreaterThanOrEqual(LAYER_Z_INDEX_BASE)
    expect(indexes[1]).toBe((indexes[0] ?? 0) + 1)

    first.unmount()
    second.unmount()
  })

  it('should keep an explicit z-index on the panel', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { modelValue: true, trigger: 'manual', zIndex: 3000 },
      slots: { default: '<button>Trigger</button>', content: '<span>Content</span>' },
    })

    await flush()

    const panel = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!

    expect(panel.style.getPropertyValue('--popover-index')).toBe('3000')

    wrapper.unmount()
  })

  it('should render the single child as the trigger when as-child is set', () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { asChild: true, trigger: 'click' },
      slots: {
        default: '<button aria-label="Open">Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const trigger = document.body.querySelector<HTMLElement>('.pxd-popover')

    expect(trigger?.tagName).toBe('BUTTON')
    expect(trigger?.getAttribute('aria-label')).toBe('Open')
    expect(trigger?.className).toBe('pxd-popover')
    expect(document.body.querySelector('div.pxd-popover')).toBeNull()

    wrapper.unmount()
  })

  it('should keep the caller attributes and listeners on the trigger child', async () => {
    const onFocus = vi.fn()
    const onClick = vi.fn()
    const childClick = vi.fn()

    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: {
        asChild: true,
        trigger: 'click',
        id: 'region-trigger',
        'aria-label': 'Region',
        onFocus,
        onClick,
      },
      slots: {
        default: () => h('button', { onClick: childClick }, 'Trigger'),
        content: '<span>Content</span>',
      },
    })

    // Vue drops a handler attached in the same millisecond the event is stamped; let the clock advance.
    await flush()

    const trigger = document.body.querySelector<HTMLButtonElement>('button')!

    expect(trigger.id).toBe('region-trigger')
    expect(trigger.getAttribute('aria-label')).toBe('Region')

    trigger.dispatchEvent(new FocusEvent('focus'))

    expect(onFocus).toHaveBeenCalledTimes(1)

    trigger.click()
    await flush()

    expect(childClick).toHaveBeenCalledTimes(1)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('trigger-click')).toHaveLength(1)
    expect(document.body.querySelector('.pxd-popover--wrapper')?.getAttribute('data-visible')).toBe(
      'true',
    )

    wrapper.unmount()
  })

  it('should keep the child ref when as-child owns the trigger', () => {
    const buttonRef = ref<HTMLElement | null>(null)

    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { asChild: true },
      slots: {
        default: () => h('button', { ref: buttonRef }, 'Trigger'),
      },
    })

    expect(buttonRef.value).toBe(document.body.querySelector('button'))
    expect(buttonRef.value?.hasAttribute('data-popover')).toBe(true)

    wrapper.unmount()
  })

  it('should warn and keep the wrapper when as-child gets more than one child', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { asChild: true },
      slots: {
        default: '<button>One</button><button>Two</button>',
      },
    })

    expect(warn).toHaveBeenCalled()
    expect(document.body.querySelector('div.pxd-popover')).not.toBeNull()

    warn.mockRestore()
    wrapper.unmount()
  })

  it('should announce the popup state on the aria target instead of the trigger', async () => {
    const target = document.createElement('span')
    document.body.append(target)

    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { asChild: true, trigger: 'click', ariaTarget: target },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const trigger = document.body.querySelector<HTMLButtonElement>('button')!

    expect(target.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('aria-expanded')).toBe(false)

    trigger.click()
    await flush()

    expect(target.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.hasAttribute('aria-haspopup')).toBe(false)

    wrapper.unmount()

    expect(target.hasAttribute('aria-expanded')).toBe(false)
    expect(target.hasAttribute('aria-haspopup')).toBe(false)

    target.remove()
  })

  it('should take the panel out of the tab order and the accessibility tree while closed', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click' },
      slots: {
        default: '<button data-trigger>Trigger</button>',
        content: '<button data-inside>Inside</button>',
      },
    })

    await flush()

    const panel = () => document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!
    const trigger = document.body.querySelector<HTMLElement>('[data-trigger]')!

    trigger.click()
    await flush()

    expect(panel().hasAttribute('inert')).toBe(false)

    trigger.click()
    await flush()

    expect(panel().getAttribute('data-visible')).toBe('false')
    expect(panel().hasAttribute('aria-hidden')).toBe(false)
    expect(panel().hasAttribute('inert')).toBe(true)

    wrapper.unmount()
  })

  it('should follow the trigger element when as-child swaps its root while open', async () => {
    const box = (width: number) => ({
      width,
      height: 10,
      top: 0,
      left: 0,
      right: width,
      bottom: 10,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    const widthSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        return box(Number(this.dataset.width ?? 100)) as DOMRect
      })

    const SwappingChild = defineComponent({
      props: { alt: Boolean },
      setup: (childProps) => () =>
        h(
          'button',
          { key: String(childProps.alt), 'data-width': childProps.alt ? '200' : '100' },
          'Trigger',
        ),
    })

    const alt = ref(false)
    const Host = defineComponent({
      setup: () => () =>
        h(
          Popover,
          { asChild: true, trigger: 'click', matchWidth: true },
          {
            default: () => h(SwappingChild, { alt: alt.value }),
            content: () => h('span', 'Content'),
          },
        ),
    })

    const wrapper = mount(Host, { attachTo: document.body })
    await flush()

    const trigger = document.body.querySelector<HTMLElement>('[data-popover]')!

    trigger.click()
    await flush()

    const panel = () => document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!

    const panelElement = panel()

    expect(panelElement.style.getPropertyValue('--popover-trigger-width')).toBe('100px')

    alt.value = true
    await flush()
    await flush()

    const next = document.body.querySelector<HTMLElement>('[data-popover]')!

    expect(next).not.toBe(trigger)
    expect(next.dataset.width).toBe('200')
    expect(panel()).toBe(panelElement)
    expect(panelElement.style.getPropertyValue('--popover-trigger-width')).toBe('200px')

    widthSpy.mockRestore()
    wrapper.unmount()
  })

  it('should keep a named dialog sheet modal and leave other roles alone', async () => {
    const dialog = mount(Popover, {
      attachTo: document.body,
      props: { layout: 'sheet', contentRole: 'dialog', trigger: 'manual', modelValue: true },
      slots: { default: '<button>Trigger</button>', content: '<span>Content</span>' },
    })

    await flush()

    const panel = () => document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!

    expect(panel().getAttribute('role')).toBe('dialog')
    expect(panel().getAttribute('aria-modal')).toBe('true')

    dialog.unmount()
    await flush()

    const tooltip = mount(Popover, {
      attachTo: document.body,
      props: { layout: 'sheet', contentRole: 'tooltip', trigger: 'manual', modelValue: true },
      slots: { default: '<button>Trigger</button>', content: '<span>Content</span>' },
    })

    await flush()

    expect(panel().getAttribute('role')).toBe('tooltip')
    expect(panel().hasAttribute('aria-modal')).toBe(false)

    tooltip.unmount()
  })

  it('should warn when the as-child child drops the merged attributes', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const SilentChild = defineComponent({
      name: 'SilentChild',
      inheritAttrs: false,
      setup: () => () => h('button', 'Trigger'),
    })

    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { asChild: true },
      slots: {
        default: () => h(SilentChild),
      },
    })

    expect(warn).toHaveBeenCalled()
    expect(document.body.querySelector('button')?.hasAttribute('data-popover')).toBe(false)

    warn.mockRestore()
    wrapper.unmount()
  })

  it('should keep the wrapper when as-child is combined with trigger-selector', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { asChild: true, triggerSelector: '[data-trigger]' },
      slots: {
        default: '<div><button data-trigger>One</button></div>',
      },
    })

    expect(warn).toHaveBeenCalled()
    expect(document.body.querySelector('div.pxd-popover')).not.toBeNull()

    warn.mockRestore()
    wrapper.unmount()
  })

  it('should leave a popup role the trigger already declares', async () => {
    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { asChild: true, trigger: 'click' },
      slots: {
        default: '<button aria-haspopup="listbox">Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    const trigger = document.body.querySelector<HTMLButtonElement>('button')!

    trigger.click()
    await flush()

    expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    trigger.click()
    await flush()

    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    wrapper.unmount()
  })

  it('should clear focus from an inside button when a non-click popover closes', async () => {
    const visible = ref(false)
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              Popover,
              {
                trigger: 'manual',
                modelValue: visible.value,
                'onUpdate:modelValue': (v: boolean) => {
                  visible.value = v
                },
              },
              {
                default: () => h('div', 'Non-focusable trigger'),
                content: () =>
                  h(
                    'button',
                    {
                      'data-inside': '',
                      onClick: () => {
                        visible.value = false
                      },
                    },
                    'Close',
                  ),
              },
            )
        },
      }),
      { attachTo: document.body },
    )

    visible.value = true
    await flush()
    await flush()

    const panel = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!
    const inside = panel.querySelector<HTMLButtonElement>('[data-inside]')!

    inside.focus()
    expect(document.activeElement).toBe(inside)

    inside.click()
    await flush()

    expect(panel.getAttribute('data-visible')).toBe('false')
    expect(panel.hasAttribute('inert')).toBe(true)
    expect(panel.contains(document.activeElement)).toBe(false)

    wrapper.unmount()
  })

  it('should return focus to the trigger when closing via an inside button', async () => {
    const visible = ref(false)
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              Popover,
              {
                trigger: 'click',
                modelValue: visible.value,
                'onUpdate:modelValue': (v: boolean) => {
                  visible.value = v
                },
              },
              {
                default: () => h('button', { 'data-trigger': '' }, 'Open'),
                content: () =>
                  h(
                    'button',
                    {
                      'data-inside': '',
                      onClick: () => {
                        visible.value = false
                      },
                    },
                    'Confirm',
                  ),
              },
            )
        },
      }),
      { attachTo: document.body },
    )

    const trigger = document.body.querySelector<HTMLButtonElement>('[data-trigger]')!
    trigger.click()
    await flush()
    await flush()

    const panel = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!
    const inside = panel.querySelector<HTMLButtonElement>('[data-inside]')!

    inside.focus()
    expect(document.activeElement).toBe(inside)

    inside.click()
    await flush()

    expect(panel.getAttribute('data-visible')).toBe('false')
    expect(document.activeElement).toBe(trigger)

    wrapper.unmount()
  })

  it('should not pull focus back to the trigger when closed by an outside press', async () => {
    const outside = document.createElement('button')
    outside.textContent = 'Outside'
    document.body.appendChild(outside)

    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'click' },
      slots: {
        default: '<button data-trigger>Open</button>',
        content: '<button data-inside>Inside</button>',
      },
    })

    const trigger = document.body.querySelector<HTMLButtonElement>('[data-trigger]')!
    trigger.focus()
    trigger.click()
    await flush()
    await flush()

    const panel = document.body.querySelector<HTMLElement>('.pxd-popover--wrapper')!
    const inside = panel.querySelector<HTMLButtonElement>('[data-inside]')!

    inside.focus()
    expect(document.activeElement).toBe(inside)

    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await flush()

    expect(panel.getAttribute('data-visible')).toBe('false')
    expect(panel.contains(document.activeElement)).toBe(false)
    expect(document.activeElement).not.toBe(trigger)

    wrapper.unmount()
  })

  it('should keep the panel in a dialog holding the trigger when that dialog has no PXD host', async () => {
    const Host = defineComponent({
      components: { Popover },
      template: `
        <dialog open>
          <Popover trigger="click">
            <button type="button" data-trigger>Open</button>
            <template #content><span>Content</span></template>
          </Popover>
        </dialog>
      `,
    })
    const wrapper = mount(Host, { attachTo: document.body })

    const trigger = document.body.querySelector<HTMLButtonElement>('[data-trigger]')!
    trigger.click()
    await flush()

    const dialog = document.body.querySelector('dialog')!
    const panel = dialog.querySelector('.pxd-popover--wrapper')

    expect(panel).not.toBeNull()
    expect(panel?.getAttribute('data-visible')).toBe('true')

    wrapper.unmount()
  })

  it('should keep the panel open when it only sits outside the trigger clipping context', async () => {
    mocks.computePosition.mockImplementation(async () => ({
      x: 42,
      y: 64,
      placement: 'right',
      strategy: 'fixed',
      middlewareData: { hide: { escaped: true, referenceHidden: false } },
    }))

    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'hover', position: 'right' },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('.pxd-popover').trigger('pointerover')
    await flush()

    const update = vi.mocked(autoUpdate).mock.calls.at(-1)?.[2]
    update?.()
    await flush()

    const panel = document.body.querySelector('.pxd-popover--wrapper')

    expect(panel?.getAttribute('data-visible')).toBe('true')
    expect(wrapper.emitted('hide')).toBeUndefined()
    const strategies = vi
      .mocked(hide)
      .mock.calls.map(([options]) =>
        options && typeof options === 'object' ? options.strategy : undefined,
      )

    expect(strategies).not.toContain('escaped')
    expect(strategies).toContain('referenceHidden')

    wrapper.unmount()

    mocks.computePosition.mockImplementation(async () => ({
      x: 42,
      y: 64,
      placement: 'bottom',
      strategy: 'absolute',
      middlewareData: {},
    }))
  })

  it('should hide the panel when the trigger is clipped out of view', async () => {
    mocks.computePosition.mockImplementation(async () => ({
      x: 42,
      y: 64,
      placement: 'bottom',
      strategy: 'fixed',
      middlewareData: { hide: { escaped: false, referenceHidden: true } },
    }))

    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'hover' },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('.pxd-popover').trigger('pointerover')
    await flush()

    const update = vi.mocked(autoUpdate).mock.calls.at(-1)?.[2]
    update?.()
    await flush()

    expect(wrapper.emitted('hide')).toHaveLength(1)
    expect(
      document.body.querySelector('.pxd-popover--wrapper')?.getAttribute('data-visible'),
    ).toBe('false')

    wrapper.unmount()

    mocks.computePosition.mockImplementation(async () => ({
      x: 42,
      y: 64,
      placement: 'bottom',
      strategy: 'absolute',
      middlewareData: {},
    }))
  })

  it('should hand the raw arrow offset to CSS without clamping it in JS', async () => {
    mocks.computePosition.mockImplementation(async () => ({
      x: 42,
      y: 64,
      placement: 'right',
      strategy: 'fixed',
      middlewareData: { arrow: { x: 3, y: 2, centerOffset: 0 } },
    }))

    const wrapper = mount(Popover, {
      attachTo: document.body,
      props: { trigger: 'hover', position: 'right', showArrow: true },
      slots: {
        default: '<button>Trigger</button>',
        content: '<span>Content</span>',
      },
    })

    await wrapper.find('.pxd-popover').trigger('pointerover')
    await flush()

    const arrow = document.body.querySelector<HTMLElement>('.pxd-popover--arrow')!

    expect(arrow.style.getPropertyValue('--popover-arrow-x')).toBe('3px')
    expect(arrow.style.getPropertyValue('--popover-arrow-y')).toBe('2px')
    expect(arrow.style.left).toBe('')
    expect(arrow.style.top).toBe('')

    wrapper.unmount()

    mocks.computePosition.mockImplementation(async () => ({
      x: 42,
      y: 64,
      placement: 'bottom',
      strategy: 'absolute',
      middlewareData: {},
    }))
  })
})
