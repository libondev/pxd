import type { ContextMapBlock, ContextMapCompaction } from '../../src/components/context-map/types'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, h, markRaw, nextTick } from 'vue'
import { createAgent } from '../../src/agent'
import ConfigProvider from '../../src/components/config-provider/index.vue'
import ContextMap from '../../src/components/context-map/index.vue'
import zhCN from '../../src/locales/zh-cn.js'
import {
  computeCompactionStats,
  computeContextTreemap,
  formatContextTokens,
} from '../../src/utils/_internal/context-map-layout.js'

const FakeIcon = markRaw(
  defineComponent({
    name: 'FakeIcon',
    render: () => h('svg', { class: 'fake-icon' }),
  }),
)

const sampleBlocks: ContextMapBlock[] = [
  {
    id: 'system',
    label: 'System prompt',
    kind: 'system',
    tokens: 6200,
    detail: 'Agent rules and repo instructions.',
  },
  {
    id: 'tools',
    label: 'Tool definitions',
    kind: 'tools',
    tokens: 14800,
    detail: 'JSON schemas for active developer integrations.',
  },
  {
    id: 'file',
    label: 'payment.ts',
    kind: 'file',
    tokens: 24000,
    icon: FakeIcon,
  },
  {
    id: 'chat',
    label: 'Chat history',
    kind: 'chat',
    tokens: 35000,
  },
]

const beforeBlocks: ContextMapBlock[] = [
  { id: 'system', label: 'System prompt', kind: 'system', tokens: 6000 },
  { id: 'file', label: 'payment.ts', kind: 'file', tokens: 24000 },
  { id: 'old-chat', label: 'Old chat', kind: 'chat', tokens: 50000 },
  { id: 'logs', label: 'Test logs', kind: 'result', tokens: 40000 },
  { id: 'stale', label: 'Stale diff', kind: 'result', tokens: 20000 },
]

const afterBlocks: ContextMapBlock[] = [
  { id: 'system', label: 'System prompt', kind: 'system', tokens: 6000 },
  { id: 'file', label: 'payment.ts', kind: 'file', tokens: 24000 },
  { id: 'summary', label: 'Summary', kind: 'summary', tokens: 10000 },
]

const sampleCompaction: ContextMapCompaction = {
  before: beforeBlocks,
  summarized: ['old-chat', 'logs'],
  dropped: ['stale'],
  summary: 'summary',
}

function tileButton(wrapper: ReturnType<typeof mount>, id: string) {
  return wrapper.find(`button[data-tile="${id}"]`)
}

function getCard(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('[role="tooltip"]')
}

describe('context-map layout utilities', () => {
  it('formats token counts across ranges', () => {
    expect(formatContextTokens(0)).toBe('0')
    expect(formatContextTokens(-50)).toBe('0')
    expect(formatContextTokens(850)).toBe('850')
    expect(formatContextTokens(6200)).toBe('6.2k')
    expect(formatContextTokens(12000)).toBe('12k')
    expect(formatContextTokens(91800)).toBe('91.8k')
    expect(formatContextTokens(170000)).toBe('170k')
    expect(formatContextTokens(999_600)).toBe('1M')
    expect(formatContextTokens(1_250_000)).toBe('1.3M')
  })

  it('computes an ordered treemap covering 100% of the container area', () => {
    const entries = [
      { id: 'a', tokens: 6000 },
      { id: 'b', tokens: 14000 },
      { id: 'c', tokens: 30000 },
      { id: 'zero', tokens: 0 },
      { id: 'neg', tokens: -100 },
      { id: 'd', tokens: 50000 },
    ]
    const rects = computeContextTreemap(entries, 640, 280)

    expect(rects.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd'])

    const totalArea = rects.reduce((sum, r) => sum + r.width * r.height, 0)
    expect(totalArea).toBeCloseTo(640 * 280, 4)

    for (const rect of rects) {
      expect(rect.width).toBeGreaterThan(0)
      expect(rect.height).toBeGreaterThan(0)
      expect(rect.x).toBeGreaterThanOrEqual(0)
      expect(rect.y).toBeGreaterThanOrEqual(0)
      expect(rect.x + rect.width).toBeLessThanOrEqual(640 + 1e-6)
      expect(rect.y + rect.height).toBeLessThanOrEqual(280 + 1e-6)
    }

    expect(computeContextTreemap([], 640, 280)).toEqual([])
    expect(computeContextTreemap(entries, 0, 280)).toEqual([])
  })

  it('computes compaction stats with explicit and implicit summary detection', () => {
    const stats = computeCompactionStats(afterBlocks, sampleCompaction)

    expect(stats.beforeTokens).toBe(140000)
    expect(stats.afterTokens).toBe(40000)
    expect(stats.keptCount).toBe(2)
    expect(stats.keptTokens).toBe(30000)
    expect(stats.summarizedCount).toBe(2)
    expect(stats.summarizedBeforeTokens).toBe(90000)
    expect(stats.summarizedAfterTokens).toBe(10000)
    expect(stats.droppedCount).toBe(1)
    expect(stats.droppedTokens).toBe(20000)
    expect(stats.summaryId).toBe('summary')
    expect(stats.fateMap.get('system')).toBe('kept')
    expect(stats.fateMap.get('old-chat')).toBe('summarized')
    expect(stats.fateMap.get('stale')).toBe('dropped')

    const implicit = computeCompactionStats(afterBlocks, {
      before: beforeBlocks,
      summarized: ['old-chat'],
    })
    expect(implicit.summaryId).toBe('summary')
    expect(implicit.summarizedAfterTokens).toBe(10000)
  })
})

describe('context-map component', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders treemap tiles, free space, heading and ARIA labels', () => {
    const wrapper = mount(ContextMap, {
      props: { data: sampleBlocks, limit: 200000 },
    })

    expect(wrapper.find('[data-context-map]').exists()).toBe(true)
    expect(wrapper.find('[role="list"]').attributes('aria-label')).toBe('Context')
    expect(wrapper.findAll('[role="listitem"]')).toHaveLength(5)
    expect(tileButton(wrapper, 'system').attributes('aria-label')).toContain('System prompt')
    expect(tileButton(wrapper, 'system').attributes('aria-label')).toContain('6.2k')
    expect(wrapper.find('[data-kind="free"]').attributes('aria-label')).toContain('Free')
    expect(wrapper.find('.pxd-context-map--pct').text()).toBe('40%')
    expect(wrapper.find('.pxd-context-map--pct').attributes('data-level')).toBe('normal')

    const hiddenHeading = mount(ContextMap, {
      props: { data: sampleBlocks, limit: 200000, heading: '' },
    })
    expect(hiddenHeading.find('.pxd-context-map--title').exists()).toBe(false)

    wrapper.unmount()
    hiddenHeading.unmount()
  })

  it('updates fill level thresholds and omits free space when full or exceeded', async () => {
    const wrapper = mount(ContextMap, {
      props: { data: [{ id: 'a', label: 'A', kind: 'chat', tokens: 75000 }], limit: 100000 },
    })

    expect(wrapper.find('.pxd-context-map--pct').attributes('data-level')).toBe('high')
    expect(wrapper.find('[data-kind="free"]').exists()).toBe(true)

    await wrapper.setProps({
      data: [{ id: 'a', label: 'A', kind: 'chat', tokens: 90000 }],
    })
    expect(wrapper.find('.pxd-context-map--pct').attributes('data-level')).toBe('full')

    await wrapper.setProps({
      data: [{ id: 'a', label: 'A', kind: 'chat', tokens: 120000 }],
    })
    expect(wrapper.find('.pxd-context-map--pct').text()).toBe('120%')
    expect(wrapper.find('[data-kind="free"]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('renders empty state when there are no blocks and no free capacity', () => {
    const wrapper = mount(ContextMap, {
      props: { data: [], limit: 0, emptyText: 'Nothing here' },
    })

    expect(wrapper.find('.pxd-context-map--empty').text()).toBe('Nothing here')
    expect(wrapper.find('[role="list"]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('localizes copy using ConfigProvider', () => {
    const wrapper = mount({
      components: { ConfigProvider, ContextMap },
      setup: () => ({
        locale: zhCN,
        data: afterBlocks,
        compaction: sampleCompaction,
      }),
      template:
        '<ConfigProvider :locale="locale"><ContextMap :data="data" :limit="200000" :compaction="compaction" /></ConfigProvider>',
    })

    expect(wrapper.find('.pxd-context-map--heading').text()).toBe('上下文')
    expect(wrapper.find('[data-kind="free"]').attributes('aria-label')).toContain('空闲')
    expect(wrapper.find('.pxd-context-map--compare').attributes('aria-label')).toBe('压缩对比视图')
    expect(wrapper.find('button[data-view="before"]').text()).toBe('压缩前')
    expect(wrapper.find('button[data-view="after"]').text()).toBe('压缩后')

    wrapper.unmount()
  })

  it('shows detail card on hover and hides after leave delay', async () => {
    vi.useFakeTimers()
    const wrapper = mount(ContextMap, {
      props: { data: sampleBlocks, limit: 200000 },
    })

    expect(getCard()).toBeNull()

    const tools = tileButton(wrapper, 'tools')
    await tools.trigger('pointerenter')

    const card = getCard()
    expect(card).not.toBeNull()
    expect(card?.textContent).toContain('Tool definitions')
    expect(card?.textContent).toContain('JSON schemas for active developer integrations.')

    await tools.trigger('pointerleave')
    expect(getCard()).not.toBeNull()

    card?.dispatchEvent(new PointerEvent('pointerenter'))
    vi.advanceTimersByTime(150)
    await nextTick()
    expect(getCard()).not.toBeNull()

    card?.dispatchEvent(new PointerEvent('pointerleave'))
    vi.advanceTimersByTime(150)
    await nextTick()
    expect(getCard()).toBeNull()

    wrapper.unmount()
  })

  it('ignores touch pointer hover events', async () => {
    const wrapper = mount(ContextMap, {
      props: { data: sampleBlocks, limit: 200000 },
    })

    const tools = tileButton(wrapper, 'tools')
    tools.element.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' }))
    await nextTick()
    expect(getCard()).toBeNull()

    wrapper.unmount()
  })

  it('supports roving tabindex and arrow key navigation across tiles', async () => {
    const wrapper = mount(ContextMap, {
      attachTo: document.body,
      props: { data: sampleBlocks, limit: 200000 },
    })

    const system = tileButton(wrapper, 'system')
    const tools = tileButton(wrapper, 'tools')
    const file = tileButton(wrapper, 'file')
    const chat = tileButton(wrapper, 'chat')

    expect(system.attributes('tabindex')).toBe('0')
    expect(tools.attributes('tabindex')).toBe('-1')

    await system.trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(tools.element)
    expect(tools.attributes('tabindex')).toBe('0')
    expect(system.attributes('tabindex')).toBe('-1')

    await tools.trigger('keydown', { key: 'End' })
    expect(document.activeElement).toBe(chat.element)

    await chat.trigger('keydown', { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(file.element)

    await file.trigger('keydown', { key: 'Home' })
    expect(document.activeElement).toBe(system.element)

    wrapper.unmount()
  })

  it('pins and unpins tiles via click, free space click, Escape, and outside click', async () => {
    const wrapper = mount(ContextMap, {
      attachTo: document.body,
      props: { data: sampleBlocks, limit: 200000 },
    })

    const system = tileButton(wrapper, 'system')
    await system.trigger('click')

    expect(system.attributes('data-pinned')).toBeDefined()
    expect(system.attributes('aria-pressed')).toBe('true')
    expect(getCard()?.hasAttribute('data-pinned')).toBe(true)
    expect(wrapper.emitted('update:model-value')?.[0]).toEqual(['system'])
    expect(wrapper.emitted('select')?.[0]?.[0]).toMatchObject({ id: 'system' })

    // Second click unpins and dismisses the card immediately
    await system.trigger('click')
    expect(system.attributes('aria-pressed')).toBe('false')
    expect(getCard()).toBeNull()
    expect(wrapper.emitted('update:model-value')?.[1]).toEqual([null])
    expect(wrapper.emitted('select')?.[1]?.[0]).toBeNull()

    // Pin again and click free space
    await system.trigger('click')
    await wrapper.find('[data-kind="free"]').trigger('click')
    expect(wrapper.emitted('update:model-value')?.[3]).toEqual([null])
    expect(wrapper.emitted('select')?.[3]?.[0]).toBeNull()

    // Pin again, focus, and press Escape — card must dismiss via the layer stack
    await system.trigger('focus')
    await system.trigger('click')
    await nextTick()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(system.attributes('aria-pressed')).toBe('false')
    expect(getCard()).toBeNull()

    // Hover-only tooltip also dismisses on Escape
    await system.trigger('pointerenter')
    await nextTick()
    expect(getCard()).not.toBeNull()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(getCard()).toBeNull()

    // Pin again and click outside
    await system.trigger('click')
    await nextTick()
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await nextTick()
    expect(system.attributes('aria-pressed')).toBe('false')

    wrapper.unmount()
  })

  it('auto-clears pinned block with sync reason when removed from data', async () => {
    const wrapper = mount(ContextMap, {
      props: { data: sampleBlocks, limit: 200000, defaultValue: 'tools' },
    })

    expect(tileButton(wrapper, 'tools').attributes('aria-pressed')).toBe('true')

    await wrapper.setProps({
      data: sampleBlocks.filter((b) => b.id !== 'tools'),
    })

    const changes = wrapper.emitted('change')
    expect(changes?.[0]?.[0]).toBeNull()
    expect(changes?.[0]?.[1]).toMatchObject({ reason: 'sync' })

    wrapper.unmount()
  })

  it('renders compaction placeholder, status pill, and Before/After toggle with fates', async () => {
    const uncompacted = mount(ContextMap, {
      props: { data: sampleBlocks, limit: 200000, compaction: null, status: 'Compacting' },
    })

    expect(uncompacted.find('.pxd-context-map--status').text()).toContain('Compacting')
    expect(uncompacted.find('.pxd-context-map--compare').exists()).toBe(false)
    expect(uncompacted.find('.pxd-context-map--footer').text()).toContain('Not compacted yet')

    const compacted = mount(ContextMap, {
      props: {
        data: afterBlocks,
        limit: 200000,
        compaction: sampleCompaction,
      },
    })

    expect(compacted.find('.pxd-context-map--compare').attributes('aria-label')).toBe(
      'Compaction view',
    )
    expect(compacted.find('.pxd-context-map--footer').text()).toContain('140k → 40k')
    expect(compacted.find('.pxd-context-map--footer').text()).toContain('2 kept')
    expect(compacted.find('.pxd-context-map--footer').text()).toContain('2 summarized')
    expect(compacted.find('.pxd-context-map--footer').text()).toContain('1 dropped')

    // Hover summary in after view shows compaction origin
    await tileButton(compacted, 'summary').trigger('pointerenter')
    expect(getCard()?.textContent).toContain('From 2 blocks, 90k before')

    // Switch to Before view
    await compacted.find('button[data-view="before"]').trigger('click')
    expect(compacted.emitted('update:view')?.[0]).toEqual(['before'])
    expect(compacted.emitted('view-change')?.[0]?.[0]).toBe('before')
    expect(tileButton(compacted, 'system').attributes('data-fate')).toBe('kept')
    expect(tileButton(compacted, 'old-chat').attributes('data-fate')).toBe('summarized')
    expect(tileButton(compacted, 'stale').attributes('data-fate')).toBe('dropped')

    uncompacted.unmount()
    compacted.unmount()
  })

  it('supports custom slots and exposed methods', async () => {
    const wrapper = mount(ContextMap, {
      props: { data: afterBlocks, limit: 200000, compaction: sampleCompaction },
      slots: {
        heading: ({ heading }: { heading: string | number }) =>
          h('strong', { class: 'custom-h' }, heading),
        tile: ({ block }: { block: ContextMapBlock }) =>
          h('span', { class: 'custom-tile' }, `T:${block.label}`),
        detail: ({ block }: { block: ContextMapBlock }) =>
          h('div', { class: 'custom-detail' }, `D:${block.label}`),
        footer: ({ view }: { view: string }) => h('div', { class: 'custom-footer' }, `F:${view}`),
      },
    })

    expect(wrapper.find('.custom-h').text()).toBe('Context')
    expect(wrapper.find('.custom-tile').text()).toBe('T:System prompt')
    expect(wrapper.find('.custom-footer').text()).toBe('F:after')
    expect(wrapper.vm.getStats()?.beforeTokens).toBe(140000)

    wrapper.vm.selectBlock('file')
    await nextTick()
    expect(document.body.querySelector('.custom-detail')?.textContent).toBe('D:payment.ts')

    wrapper.vm.setView('before')
    await nextTick()
    expect(wrapper.find('.custom-footer').text()).toBe('F:before')

    wrapper.vm.selectBlock(null)
    await nextTick()
    expect(document.body.querySelector('.custom-detail')).toBeNull()

    wrapper.unmount()
  })

  it('integrates with the agent bridge for snapshot and act', async () => {
    const root = document.createElement('div')
    document.body.appendChild(root)

    const onChange = vi.fn()
    const onViewChange = vi.fn()

    const Host = defineComponent({
      components: { ContextMap },
      setup() {
        return {
          data: afterBlocks,
          compaction: sampleCompaction,
          onChange,
          onViewChange,
        }
      },
      template:
        '<ContextMap aria-label="Session context" :data="data" :limit="200000" :compaction="compaction" @change="onChange" @view-change="onViewChange" />',
    })

    const wrapper = mount(Host, { attachTo: root })
    const agent = createAgent()
    const node = agent.snapshot().find((entry) => entry.component === 'context-map')

    expect(node).toBeDefined()
    expect(node).toMatchObject({
      label: 'Session context',
      value: null,
      view: 'after',
      actions: ['setValue', 'setView'],
    })

    const res = await agent.act({
      steps: [
        { ref: node!.ref, action: 'setValue', args: ['file'] },
        { ref: node!.ref, action: 'setView', args: ['before'] },
      ],
    })

    expect(res.ok).toBe(true)
    expect(onChange).toHaveBeenCalledWith('file', expect.objectContaining({ source: 'agent' }))
    expect(onViewChange).toHaveBeenCalledWith(
      'before',
      expect.objectContaining({ source: 'agent' }),
    )
    expect(agent.snapshot().find((entry) => entry.component === 'context-map')).toMatchObject({
      value: 'file',
      view: 'before',
    })

    wrapper.unmount()
    root.remove()
  })
})
