# Context Map

An interactive ordered treemap showing what fills an AI agent's context window—system prompts, tools, memory, files, chat history, tool results, and compaction summaries—with hover/pin detail inspection and before/after compaction comparison.

## Default

Hover or focus any tile to inspect its metadata, and click a tile to pin its detail card.

```vue demo
<script setup>
import IconBrandStripe from '@tabler/icons-vue/icons/IconBrandStripe'
import { markRaw } from 'vue'

const blocks = [
  {
    id: 'system',
    label: 'System prompt',
    kind: 'system',
    tokens: 6200,
    detail: 'Coding agent instructions and repository conventions.',
  },
  {
    id: 'tools',
    label: 'Tool definitions',
    kind: 'tools',
    tokens: 14800,
    detail: 'JSON schemas for active developer integrations.',
  },
  {
    id: 'memory',
    label: 'Project memory',
    kind: 'memory',
    tokens: 9400,
    detail: 'Loaded architecture decisions and coding rules.',
  },
  {
    id: 'payment-file',
    label: 'payment.ts',
    kind: 'file',
    tokens: 21500,
    icon: markRaw(IconBrandStripe),
    detail: 'Checkout webhook handler and idempotency checks.',
  },
  {
    id: 'chat',
    label: 'Chat history',
    kind: 'chat',
    tokens: 34200,
    detail: 'Conversation turns across debugging iterations.',
  },
  {
    id: 'tests',
    label: 'Test run · 20×',
    kind: 'result',
    tokens: 26800,
    detail: 'Captured vitest output and stack traces.',
  },
]
</script>

<template>
  <PContextMap :limit="200000" :data="blocks" :compaction="null" />
</template>
```

## Before and After Compaction

Provide `compaction` to display the `Before | After` comparison switch and the fates summary row under the treemap. Kept blocks remain solid, summarized blocks show a dashed outline with a sparkle indicator, and dropped blocks render desaturated with strikethrough labels.

```vue demo
<script setup>
import IconBrandStripe from '@tabler/icons-vue/icons/IconBrandStripe'
import { markRaw, ref } from 'vue'

const beforeBlocks = [
  { id: 'system', label: 'System prompt', kind: 'system', tokens: 6200 },
  { id: 'tools', label: 'Tool definitions', kind: 'tools', tokens: 14800 },
  { id: 'memory', label: 'Project memory', kind: 'memory', tokens: 9400 },
  {
    id: 'payment',
    label: 'payment.ts',
    kind: 'file',
    tokens: 26400,
    icon: markRaw(IconBrandStripe),
  },
  { id: 'stripe', label: 'stripe.ts', kind: 'file', tokens: 19000 },
  { id: 'old-chat', label: 'Early chat turns', kind: 'chat', tokens: 44000 },
  { id: 'search', label: 'Search results', kind: 'result', tokens: 22500 },
  { id: 'logs', label: 'Verbose test logs', kind: 'result', tokens: 20000 },
  { id: 'scratch', label: 'Stale diff output', kind: 'result', tokens: 15600 },
  { id: 'recent-chat', label: 'Latest turn', kind: 'chat', tokens: 16000 },
]

const afterBlocks = [
  { id: 'system', label: 'System prompt', kind: 'system', tokens: 6200 },
  { id: 'tools', label: 'Tool definitions', kind: 'tools', tokens: 14800 },
  { id: 'memory', label: 'Project memory', kind: 'memory', tokens: 9400 },
  {
    id: 'payment',
    label: 'payment.ts',
    kind: 'file',
    tokens: 26400,
    icon: markRaw(IconBrandStripe),
  },
  { id: 'stripe', label: 'stripe.ts', kind: 'file', tokens: 19000 },
  {
    id: 'summary',
    label: 'Summary',
    kind: 'summary',
    tokens: 8600,
    detail: 'Earlier debugging turns and tool outputs condensed into key facts.',
  },
  { id: 'recent-chat', label: 'Latest turn', kind: 'chat', tokens: 16000 },
]

const compaction = {
  before: beforeBlocks,
  summarized: ['old-chat', 'search', 'logs'],
  dropped: ['scratch'],
  summary: 'summary',
}

const view = ref('before')
</script>

<template>
  <PContextMap v-model:view="view" :limit="200000" :data="afterBlocks" :compaction="compaction" />
</template>
```

## While Compacting

Use `status` to show an active progress pill while blocks glide into a smaller summary tile.

```vue demo
<script setup>
import { ref } from 'vue'

const compacting = ref(true)
const blocks = ref([
  { id: 'system', label: 'System prompt', kind: 'system', tokens: 6200 },
  { id: 'tools', label: 'Tool definitions', kind: 'tools', tokens: 14800 },
  { id: 'files', label: 'Source files', kind: 'file', tokens: 48000 },
  { id: 'chat', label: 'Conversation', kind: 'chat', tokens: 62000 },
  { id: 'results', label: 'Tool results', kind: 'result', tokens: 38000 },
  { id: 'summary', label: 'Summary', kind: 'summary', tokens: 12000 },
])

function toggleCompact() {
  if (compacting.value) {
    compacting.value = false
    blocks.value = [
      { id: 'system', label: 'System prompt', kind: 'system', tokens: 6200 },
      { id: 'tools', label: 'Tool definitions', kind: 'tools', tokens: 14800 },
      { id: 'files', label: 'Source files', kind: 'file', tokens: 48000 },
      { id: 'summary', label: 'Summary', kind: 'summary', tokens: 14400 },
    ]
  } else {
    compacting.value = true
    blocks.value = [
      { id: 'system', label: 'System prompt', kind: 'system', tokens: 6200 },
      { id: 'tools', label: 'Tool definitions', kind: 'tools', tokens: 14800 },
      { id: 'files', label: 'Source files', kind: 'file', tokens: 48000 },
      { id: 'chat', label: 'Conversation', kind: 'chat', tokens: 62000 },
      { id: 'results', label: 'Tool results', kind: 'result', tokens: 38000 },
      { id: 'summary', label: 'Summary', kind: 'summary', tokens: 12000 },
    ]
  }
}
</script>

<template>
  <PStack direction="vertical" gap="3">
    <PContextMap :limit="200000" :data="blocks" :status="compacting ? 'Compacting' : ''" />
    <div>
      <PButton size="sm" @click="toggleCompact">
        {{ compacting ? 'Finish compaction' : 'Replay compacting' }}
      </PButton>
    </div>
  </PStack>
</template>
```

## Select a Block

Listen to `select` when tiles are pinned or unpinned by clicking a tile or the free space area.

```vue demo
<script setup>
import { ref } from 'vue'

const data = [
  { id: 'sys', label: 'System', kind: 'system', tokens: 5000 },
  { id: 'tools', label: 'Tools', kind: 'tools', tokens: 18000 },
  { id: 'file', label: 'index.vue', kind: 'file', tokens: 24000 },
  { id: 'chat', label: 'Messages', kind: 'chat', tokens: 46000 },
]

const selectedLabel = ref('None')

function onSelect(block) {
  selectedLabel.value = block ? `${block.label} (${block.tokens} tokens)` : 'None'
}
</script>

<template>
  <PStack direction="vertical" gap="2">
    <PContextMap :limit="128000" :data="data" @select="onSelect" />
    <p class="text-xs text-foreground-secondary">Selected: {{ selectedLabel }}</p>
  </PStack>
</template>
```

## Empty

```vue demo
<template>
  <PContextMap :data="[]" empty-text="No context blocks recorded yet" />
</template>
```

## Keyboard

| Key | Action |
| --- | --- |
| `ArrowLeft` / `ArrowUp` | Move focus to the previous tile. |
| `ArrowRight` / `ArrowDown` | Move focus to the next tile. |
| `Home` / `End` | Move focus to the first or last tile. |
| `Escape` | Dismiss the active hover, focus, or pinned detail card. |

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| data | `ContextMapData` | `[]` | Active context blocks in display order. |
| limit | `number` | `0` | Context window size in tokens. Remaining room renders as hatched free space. |
| heading | `ComponentText` | - | Heading shown on the left of the header bar. Pass `''` to hide it. |
| compaction | `ContextMapCompaction \| null` | - | Last compaction snapshot. Passing `null` renders a placeholder footer row to preserve height. |
| view | `ContextMapView` | - | Controlled compaction comparison side (`'before'` or `'after'`). |
| default-view | `ContextMapView` | `'after'` | Initial comparison side when uncontrolled. |
| status | `ComponentText` | - | Short progress pill shown in the header bar (e.g. `'Compacting'`). |
| model-value | `ContextMapModelValue` | - | Controlled pinned block id. |
| default-value | `ContextMapModelValue` | `null` | Initial pinned block id when uncontrolled. |
| dimension | `number \| string` | - | Height of the treemap area as a CSS length or pixel number. |
| animated | `boolean` | `true` | Whether tile transitions, rolling footer text, and the usage shimmer animate. |
| empty-text | `ComponentText` | `''` | Text rendered when there are no blocks and no free capacity. |
| token-format | `(tokens: number) => string` | - | Custom formatter for token counts. |

### ContextMapBlock

| Name | Type | Description |
| --- | --- | --- |
| id | `ComponentValue` | Stable identifier used to animate tiles across updates. |
| label | `ComponentText` | Visible name inside the tile and detail card. |
| kind | `ContextMapBlockKind` | Tint category: `'system' \| 'tools' \| 'memory' \| 'file' \| 'chat' \| 'result' \| 'summary'`. |
| tokens | `number` | Token count controlling the tile's proportional area. |
| detail | `ComponentText` | Optional description displayed in the hover/pinned detail card. |
| icon | `string \| Component` | Optional icon URL or Vue component rendered in the tile and card. |

### ContextMapCompaction

| Name | Type | Description |
| --- | --- | --- |
| before | `ContextMapData` | Snapshot of blocks before compaction. |
| summarized | `readonly ComponentValue[]` | Block ids condensed into the summary block. |
| dropped | `readonly ComponentValue[]` | Block ids removed during compaction. |
| summary | `ComponentValue` | Summary block id in `data`; defaults to the first block with `kind: 'summary'`. |

## Events

| Name | Type | Description |
| --- | --- | --- |
| update:model-value | `(value: ContextMapModelValue) => void` | Emitted when the pinned block id changes. |
| change | `(value: ContextMapModelValue, details: ChangeDetails<ContextMapChangeReason>) => void` | Emitted when the pinned selection requests a change, before it is applied. |
| select | `(block: ContextMapBlock \| null, event: Event) => void` | Emitted when a tile or the free space area is clicked. |
| update:view | `(view: ContextMapView) => void` | Emitted when the compaction view switches between before and after. |
| view-change | `(view: ContextMapView, details: ChangeDetails<ContextMapViewChangeReason>) => void` | Emitted when the compaction view switches from the toggle or `setView()`. |

## Slots

| Name | Description |
| --- | --- |
| heading | Replaces the heading text. Slot props: `heading`. |
| tile | Replaces the inner content of a block tile. Slot props: `block`, `rect`, `selected`, `fate`, `percentage`. |
| detail | Replaces the hover/pinned inspector card body. Slot props: `block`, `pinned`, `fate`, `percentage`, `compactionStats`. |
| footer | Replaces the compaction summary row under the treemap. Slot props: `compaction`, `view`, `stats`. |
| empty | Replaces empty state content when no tiles or free space exist. |

## Methods

| Name | Type | Description |
| --- | --- | --- |
| selectBlock | `(id: ComponentValue \| null) => void` | Pin a block by id, or pass `null` to clear the selection. |
| setView | `(view: ContextMapView) => void` | Switch between `'before'` and `'after'` compaction views. |
| getStats | `() => ContextMapCompactionStats \| null` | Return the computed compaction statistics for the current snapshot. |
