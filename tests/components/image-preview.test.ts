import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import ImagePreview from '../../src/components/image-preview/index.vue'
import Popover from '../../src/components/popover/index.vue'
import { pressEscape } from '../helpers/dialog'

const IMAGES = [
  { src: 'https://example.com/one.jpg', alt: 'One' },
  { src: 'https://example.com/two.jpg', alt: 'Two' },
  { src: 'https://example.com/three.jpg', alt: 'Three' },
]

function mountImagePreview(props: Record<string, unknown> = {}) {
  return mount(ImagePreview, {
    attachTo: document.body,
    props: { data: IMAGES, ...props },
  })
}

function getDialog() {
  return document.body.querySelector<HTMLElement>('[data-image-preview-dialog]')
}

function getStage() {
  return document.body.querySelector<HTMLElement>('[data-image-preview-stage]')!
}

function getPreviewImage() {
  return getDialog()!.querySelector('img')!
}

function getCounter() {
  return document.body.querySelector('[data-image-preview-counter]')?.textContent?.trim()
}

function getZoomText() {
  return document.body.querySelector('[data-image-preview-zoom]')?.textContent?.trim()
}

function clickControl(label: string) {
  const button = document.body.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)

  button!.click()
}

async function openPreview(wrapper: ReturnType<typeof mountImagePreview>, index = 0) {
  await wrapper.findAll('button')[index].trigger('click')
  await nextTick()
}

function stubDownload() {
  const blob = new Blob(['image'], { type: 'image/jpeg' })
  const fetchMock = vi.fn().mockResolvedValue({ blob: () => Promise.resolve(blob) })
  const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock')
  const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  const clickMock = vi.spyOn(HTMLElement.prototype, 'click').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.tagName === 'A') {
      return
    }

    this.dispatchEvent(
      new PointerEvent('click', { bubbles: true, composed: true, cancelable: true }),
    )
  })

  vi.stubGlobal('fetch', fetchMock)

  function getDownloadedLink() {
    return clickMock.mock.contexts.find(
      (el) => el instanceof HTMLAnchorElement,
    ) as HTMLAnchorElement
  }

  function restore() {
    clickMock.mockRestore()
    createObjectURL.mockRestore()
    revokeObjectURL.mockRestore()
    vi.unstubAllGlobals()
  }

  return { fetchMock, getDownloadedLink, restore }
}

describe('image-preview', () => {
  it('renders a thumbnail per image', () => {
    const wrapper = mountImagePreview()

    expect(wrapper.find('[data-image-preview]').exists()).toBe(true)
    expect(wrapper.findAll('button')).toHaveLength(3)
    expect(wrapper.findAll('img')).toHaveLength(3)
    expect(wrapper.findAll('img')[0].attributes('src')).toBe(IMAGES[0].src)
    expect(wrapper.findAll('button')[0].attributes('aria-label')).toBe('One')

    wrapper.unmount()
  })

  it('defaults index, closeOnPressEscape and closeOnOutsideClick', () => {
    const wrapper = mountImagePreview()

    expect(wrapper.props('index')).toBe(0)
    expect(wrapper.props('closeOnPressEscape')).toBe(true)
    expect(wrapper.props('closeOnOutsideClick')).toBe(true)

    wrapper.unmount()
  })

  it('opens the preview at the clicked thumbnail', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper, 1)

    expect(getDialog()).not.toBeNull()
    expect(getCounter()).toBe('2 / 3')
    expect(getPreviewImage().getAttribute('src')).toBe(IMAGES[1].src)
    expect(getPreviewImage().getAttribute('alt')).toBe('Two')
    expect(wrapper.emitted('index-change')).toEqual([[1]])

    wrapper.unmount()
  })

  it('keeps the image at its natural size, capped by the stage', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    const image = getPreviewImage()

    expect(image.classList.contains('max-h-full')).toBe(true)
    expect(image.classList.contains('max-w-full')).toBe(true)
    expect(image.classList.contains('size-full')).toBe(false)

    wrapper.unmount()
  })

  it('opens at the index prop when opened imperatively', async () => {
    const wrapper = mountImagePreview({ index: 2 })

    ;(wrapper.vm as unknown as { open: () => void }).open()
    await nextTick()

    expect(getCounter()).toBe('3 / 3')

    wrapper.unmount()
  })

  it('renders only the viewer in viewer mode', async () => {
    const wrapper = mountImagePreview({ mode: 'viewer' })

    expect(wrapper.props('mode')).toBe('viewer')
    expect(wrapper.find('[data-image-preview]').exists()).toBe(false)
    expect(wrapper.findAll('button')).toHaveLength(0)

    ;(wrapper.vm as unknown as { open: (index: number) => void }).open(2)
    await nextTick()

    expect(getCounter()).toBe('3 / 3')
    expect(getPreviewImage().getAttribute('src')).toBe(IMAGES[2].src)

    wrapper.unmount()
  })

  it('loads sources on demand in viewer mode', async () => {
    const first = vi.fn().mockResolvedValue('https://example.com/one.jpg')
    const second = vi.fn().mockResolvedValue('https://example.com/two.jpg')
    const wrapper = mountImagePreview({
      mode: 'viewer',
      data: [{ src: first }, { src: second }],
    })

    expect(first).not.toHaveBeenCalled()

    ;(wrapper.vm as unknown as { open: (index: number) => void }).open(1)
    await flushPromises()
    await nextTick()

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
    expect(getPreviewImage().getAttribute('src')).toBe('https://example.com/two.jpg')

    wrapper.unmount()
  })

  it('hides gallery controls for a single image', async () => {
    const wrapper = mountImagePreview({ data: [IMAGES[0]] })

    await openPreview(wrapper)

    expect(getCounter()).toBeUndefined()
    expect(document.body.querySelector('[aria-label="Previous image"]')).toBeNull()
    expect(document.body.querySelector('[aria-label="Next image"]')).toBeNull()

    wrapper.unmount()
  })

  it('switches images with the arrows and wraps around', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    clickControl('Next image')
    await nextTick()
    expect(getCounter()).toBe('2 / 3')

    clickControl('Previous image')
    clickControl('Previous image')
    await nextTick()
    expect(getCounter()).toBe('3 / 3')
    expect(wrapper.emitted('index-change')).toEqual([[1], [0], [2]])

    wrapper.unmount()
  })

  it('switches images with the arrow keys', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    document
      .querySelector('[data-image-preview-dialog]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await nextTick()
    expect(getCounter()).toBe('2 / 3')

    document
      .querySelector('[data-image-preview-dialog]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    await nextTick()
    expect(getCounter()).toBe('1 / 3')

    wrapper.unmount()
  })

  it('follows a native close it did not start', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    const dialog = document.body.querySelector('dialog')!

    dialog.close()
    await nextTick()

    expect(getDialog()).toBeNull()

    wrapper.unmount()
  })

  it('renders the panel inside the shared dialog layer without a backdrop', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    const dialog = document.body.querySelector('dialog')!

    expect(dialog.className).toContain('pxd-dialog')
    expect(dialog.className).toContain('backdrop:hidden')
    expect(dialog.contains(getDialog())).toBe(true)
    expect(dialog.querySelector('[data-dialog-layer-host]')).not.toBeNull()

    wrapper.unmount()
  })

  it('closes on Escape by default', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    pressEscape()
    await nextTick()

    expect(getDialog()).toBeNull()

    wrapper.unmount()
  })

  it('keeps the preview open on Escape when disabled', async () => {
    const wrapper = mountImagePreview({ closeOnPressEscape: false })

    await openPreview(wrapper)

    pressEscape()
    await nextTick()

    expect(getDialog()).not.toBeNull()

    wrapper.unmount()
  })

  it('closes on a backdrop click by default', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    getStage().dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()

    expect(getDialog()).toBeNull()

    wrapper.unmount()
  })

  it('keeps the preview open on a backdrop click when disabled', async () => {
    const wrapper = mountImagePreview({ closeOnOutsideClick: false })

    await openPreview(wrapper)

    getStage().dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()

    expect(getDialog()).not.toBeNull()

    wrapper.unmount()
  })

  it('does not close when the image itself is clicked', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    getPreviewImage().dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()

    expect(getDialog()).not.toBeNull()

    wrapper.unmount()
  })

  it('closes with the close button', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    clickControl('Close')
    await nextTick()

    expect(getDialog()).toBeNull()

    wrapper.unmount()
  })

  it('zooms with the toolbar and clamps the range', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    clickControl('Zoom in')
    await nextTick()
    expect(getZoomText()).toBe('125%')
    expect(getPreviewImage().style.transform).toContain('scale(1.25)')

    clickControl('Zoom out')
    await nextTick()
    expect(getZoomText()).toBe('100%')

    for (let index = 0; index < 12; index++) {
      clickControl('Zoom in')
    }
    await nextTick()
    expect(getZoomText()).toBe('400%')

    for (let index = 0; index < 20; index++) {
      clickControl('Zoom out')
    }
    await nextTick()
    expect(getZoomText()).toBe('25%')

    wrapper.unmount()
  })

  it('zooms with the wheel', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    const wheel = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true })
    getStage().dispatchEvent(wheel)
    await nextTick()

    expect(wheel.defaultPrevented).toBe(true)
    expect(getZoomText()).toBe('125%')

    wrapper.unmount()
  })

  it('rotates and resets the image', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    clickControl('Rotate')
    await nextTick()
    expect(getPreviewImage().style.transform).toContain('rotate(90deg)')

    clickControl('Rotate')
    await nextTick()
    expect(getPreviewImage().style.transform).toContain('rotate(180deg)')

    clickControl('Zoom in')
    clickControl('Reset')
    await nextTick()
    expect(getZoomText()).toBe('100%')
    expect(getPreviewImage().style.transform).toContain('scale(1)')
    expect(getPreviewImage().style.transform).toContain('rotate(0deg)')

    wrapper.unmount()
  })

  it('downloads the current image', async () => {
    const { fetchMock, getDownloadedLink, restore } = stubDownload()
    const wrapper = mountImagePreview()

    await openPreview(wrapper, 1)
    clickControl('Download')
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(IMAGES[1].src)

    const link = getDownloadedLink()

    expect(link.download).toBe('two.jpg')
    expect(link.href).toBe('blob:mock')

    wrapper.unmount()
    restore()
  })

  it('falls back to a generic name for data URLs', async () => {
    const dataUrl =
      'data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E'
    const { fetchMock, getDownloadedLink, restore } = stubDownload()
    const wrapper = mountImagePreview({ data: [{ src: dataUrl, alt: 'Data' }] })

    await openPreview(wrapper)
    clickControl('Download')
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledWith(dataUrl)
    expect(getDownloadedLink().download).toBe('image')

    wrapper.unmount()
    restore()
  })

  it('pans the image with a pointer drag', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    getStage().dispatchEvent(
      new PointerEvent('pointerdown', { button: 0, clientX: 100, clientY: 100 }),
    )
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 130, clientY: 120 }))
    await nextTick()

    expect(getPreviewImage().style.transform).toContain('translate3d(30px, 20px, 0)')

    window.dispatchEvent(new PointerEvent('pointerup'))
    await nextTick()

    getStage().dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()

    expect(getDialog()).not.toBeNull()

    wrapper.unmount()
  })

  it('resets zoom and rotation when switching images', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper)

    clickControl('Zoom in')
    clickControl('Rotate')
    await nextTick()

    clickControl('Next image')
    await nextTick()

    expect(getZoomText()).toBe('100%')
    expect(getPreviewImage().style.transform).toContain('rotate(0deg)')

    wrapper.unmount()
  })

  it('resolves loader sources for the thumbnails', async () => {
    const loader = vi.fn().mockResolvedValue('https://example.com/lazy.jpg')
    const wrapper = mountImagePreview({ data: [{ src: loader, alt: 'Lazy' }] })

    expect(wrapper.findAll('img')).toHaveLength(0)

    await flushPromises()

    expect(loader).toHaveBeenCalledTimes(1)
    expect(wrapper.findAll('img')).toHaveLength(1)
    expect(wrapper.findAll('img')[0].attributes('src')).toBe('https://example.com/lazy.jpg')

    wrapper.unmount()
  })

  it('requests the current image when the preview opens and switches', async () => {
    const wrapper = mountImagePreview()

    await openPreview(wrapper, 1)
    expect(wrapper.emitted('request')).toEqual([[1, IMAGES[1]]])

    clickControl('Next image')
    await nextTick()
    expect(wrapper.emitted('request')).toEqual([
      [1, IMAGES[1]],
      [2, IMAGES[2]],
    ])

    wrapper.unmount()
  })

  it('renders the loading and error slots', async () => {
    let resolveLazy!: (src: string) => void
    const lazy = () =>
      new Promise<string>((resolve) => {
        resolveLazy = resolve
      })
    const failing = vi.fn().mockRejectedValue(new Error('failed'))
    const wrapper = mount(ImagePreview, {
      attachTo: document.body,
      props: { data: [{ src: lazy }, { src: failing }] },
      slots: {
        loading: '<span data-loading>Loading</span>',
        error: '<span data-error>Failed</span>',
      },
    })

    await openPreview(wrapper)
    expect(document.body.querySelector('[data-loading]')).not.toBeNull()

    resolveLazy('https://example.com/lazy.jpg')
    await flushPromises()
    await nextTick()
    expect(document.body.querySelector('[data-loading]')).toBeNull()
    expect(getPreviewImage().getAttribute('src')).toBe('https://example.com/lazy.jpg')

    clickControl('Next image')
    await flushPromises()
    await nextTick()
    expect(document.body.querySelector('[data-error]')).not.toBeNull()

    wrapper.unmount()
  })

  it('teleports popovers from its slots into the dialog host', async () => {
    const wrapper = mount(ImagePreview, {
      attachTo: document.body,
      props: { data: [{ src: () => new Promise<string>(() => {}) }] },
      slots: {
        loading: `
          <Popover trigger="click">
            <button type="button" class="slot-popover-trigger">Open</button>
            <template #content><span>Menu</span></template>
          </Popover>
        `,
      },
      global: { components: { Popover } },
    })

    await openPreview(wrapper)
    document.body.querySelector<HTMLButtonElement>('.slot-popover-trigger')!.click()
    await vi.waitFor(() =>
      expect(document.body.querySelector('.pxd-popover--wrapper')).not.toBeNull(),
    )

    const dialog = document.body.querySelector('dialog')!
    const panel = document.body.querySelector('.pxd-popover--wrapper')

    expect(panel?.parentElement).toBe(dialog.querySelector('[data-dialog-layer-host]'))
    expect(Array.from(dialog.childNodes).some((node) => node.nodeType === Node.TEXT_NODE)).toBe(
      false,
    )

    wrapper.unmount()
  })

  it('passes the resolved source to the item slot', async () => {
    const loader = vi.fn().mockResolvedValue('https://example.com/lazy.jpg')
    const wrapper = mount(ImagePreview, {
      props: { data: [{ src: loader }] },
      slots: {
        item: '<span data-item>{{ status }}|{{ src }}</span>',
      },
    })

    expect(wrapper.find('[data-item]').text()).toBe('loading|')

    await flushPromises()
    expect(wrapper.find('[data-item]').text()).toBe('ready|https://example.com/lazy.jpg')

    wrapper.unmount()
  })

  it('renders the item slot', () => {
    const wrapper = mount(ImagePreview, {
      attachTo: document.body,
      props: { data: IMAGES },
      slots: {
        item: '<span data-custom-thumbnail>Custom</span>',
      },
    })

    expect(wrapper.findAll('[data-custom-thumbnail]')).toHaveLength(3)

    wrapper.unmount()
  })
})
