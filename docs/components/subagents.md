# Subagents

Swimlane timeline of agent tasks and their handoff lines.

## Default

`data` tasks sit on `agents` lanes with automatic time scaling; `from` draws curved handoffs between them. Tasks without `status` tint by lane colour; `running`, `completed`, `pending` and `error` apply status styling. Handoff curves are dashed while the target task is pending or running and solid otherwise, and selection highlights the chain with lane-coloured strokes. Idle gaps longer than 10% of the range fold into a fixed-width break showing the gap's duration; `fold-gaps` tunes or turns that off. `current-time` shows a center-fixed cursor with a time pill; drag the cursor, click the axis, scroll horizontally or use the arrow keys to move through time. Click empty plot space or press `Escape` to clear selection. `#footer` receives `stats`.

```vue demo
<script setup>
import IconBrandFigma from '@tabler/icons-vue/icons/IconBrandFigma'
import IconBrandGithub from '@tabler/icons-vue/icons/IconBrandGithub'
import IconBrandNotion from '@tabler/icons-vue/icons/IconBrandNotion'
import IconBrandSlack from '@tabler/icons-vue/icons/IconBrandSlack'
import { ref } from 'vue'

const agents = [
  { id: 'research', label: 'Researcher', description: 'Opus 5.5', role: 'orchestrator' },
  { id: 'writer', label: 'Writer', description: 'Sonnet 5.5', role: 'agent' },
  { id: 'reviewer', label: 'Reviewer', description: 'GPT-6 Sol', role: 'agent' },
]

const tasks = [
  {
    id: 'interviews',
    agent: 'research',
    label: 'Customer interviews',
    start: 0,
    duration: 4000,
    icon: [IconBrandNotion, IconBrandSlack],
    status: 'completed',
  },
  {
    id: 'draft',
    agent: 'writer',
    label: 'Draft pricing page',
    start: 4500,
    duration: 5000,
    from: 'interviews',
    icon: [IconBrandFigma, IconBrandNotion],
    status: 'completed',
  },
  {
    id: 'review',
    agent: 'reviewer',
    label: 'Review pricing copy',
    start: 16000,
    duration: 6000,
    from: 'draft',
    icon: IconBrandFigma,
    status: 'running',
  },
  {
    id: 'sync',
    agent: 'research',
    label: 'Rotate API keys',
    start: 15000,
    duration: 7000,
    icon: [IconBrandSlack, IconBrandGithub],
    status: 'running',
  },
]

const selected = ref('review')
const currentTime = ref(18000)
</script>

<template>
  <PSubagents
    v-model="selected"
    v-model:current-time="currentTime"
    :agents="agents"
    :data="tasks"
  >
    <template #footer="{ stats }">
      <div class="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
        <div class="flex items-center justify-between gap-3">
          <span class="text-foreground-secondary">Runtime</span>
          <span class="font-medium tabular-nums">{{ (stats.elapsed / 1000).toFixed(1) }} s</span>
        </div>
        <div class="flex items-center justify-between gap-3">
          <span class="text-foreground-secondary">Handoffs</span>
          <span class="font-medium tabular-nums">{{ stats.handoffs }}</span>
        </div>
        <div class="flex items-center justify-between gap-3">
          <span class="text-foreground-secondary">Steps</span>
          <span class="font-medium tabular-nums">{{ stats.completed }}/{{ stats.total }}</span>
        </div>
        <div class="flex items-center justify-between gap-3">
          <span class="text-foreground-secondary">Running</span>
          <span class="font-medium tabular-nums">{{ stats.running }}</span>
        </div>
      </div>
    </template>
  </PSubagents>
</template>
```

## User-Triggered

No `from` starts independently; a `role: 'user'` lane can hold the originating message.

```vue demo
<script setup>
const agents = [
  { id: 'user', label: 'You', role: 'user' },
  { id: 'control', label: 'Orchestrator', role: 'orchestrator' },
  { id: 'worker', label: 'Worker', role: 'agent' },
]

const tasks = [
  {
    id: 'ask',
    agent: 'user',
    label: 'Add a pricing page',
    start: 0,
    duration: 1200,
    status: 'completed',
  },
  {
    id: 'dispatch',
    agent: 'control',
    label: 'Dispatch',
    start: 1400,
    duration: 2400,
    from: 'ask',
    status: 'completed',
  },
  {
    id: 'draft',
    agent: 'worker',
    label: 'Draft outline',
    start: 6000,
    duration: 3000,
    status: 'running',
  },
]
</script>

<template>
  <PSubagents :agents="agents" :data="tasks" />
</template>
```

## Parallel Tasks

Overlapping tasks on the same lane automatically stack into sub-rows at their actual timestamps, while subsequent waves reuse freed sub-rows and sequential short tasks stay on a single row.

```vue demo
<script setup>
import { ref } from 'vue'

const agents = [
  { id: 'orchestrator', label: 'Orchestrator', description: 'Opus 5.5', role: 'orchestrator' },
  { id: 'reviewer', label: 'Reviewer', description: 'Sonnet 5.5', role: 'agent' },
  { id: 'publisher', label: 'Publisher', description: 'GPT-6 Sol', role: 'agent' },
]

const tasks = [
  {
    id: 'dispatch-home',
    agent: 'orchestrator',
    label: 'Dispatch home',
    start: 0,
    duration: 400,
    status: 'completed',
  },
  {
    id: 'dispatch-settings',
    agent: 'orchestrator',
    label: 'Dispatch settings',
    start: 400,
    duration: 400,
    status: 'completed',
  },
  {
    id: 'audit-home',
    agent: 'reviewer',
    label: 'Audit home page',
    start: 400,
    duration: 4600,
    from: 'dispatch-home',
    status: 'error',
  },
  {
    id: 'audit-settings',
    agent: 'reviewer',
    label: 'Audit settings page',
    start: 800,
    duration: 4400,
    from: 'dispatch-settings',
    status: 'completed',
  },
  {
    id: 'retry-home',
    agent: 'orchestrator',
    label: 'Retry home',
    start: 5400,
    duration: 400,
    from: 'audit-home',
    status: 'completed',
  },
  {
    id: 'verify-home',
    agent: 'reviewer',
    label: 'Re-audit home page',
    start: 5800,
    duration: 3600,
    from: 'retry-home',
    status: 'completed',
  },
  {
    id: 'verify-a11y',
    agent: 'reviewer',
    label: 'Check accessibility',
    start: 5900,
    duration: 3500,
    from: 'audit-settings',
    status: 'running',
  },
  {
    id: 'publish',
    agent: 'publisher',
    label: 'Publish report',
    start: 9800,
    duration: 2200,
    from: ['verify-home', 'verify-a11y'],
    status: 'pending',
  },
]

const selected = ref('verify-home')
</script>

<template>
  <PSubagents v-model="selected" :agents="agents" :data="tasks" />
</template>
```

## Cursor Playback

`v-model:current-time`: cursor drag, axis click, horizontal scroll and arrow keys move the timeline under the fixed center cursor; `scrubbable: false` makes it read-only.

```vue demo
<script setup>
import { onUnmounted, ref } from 'vue'

const RANGE_END = 15_000

const tasks = [
  { id: 'fetch', agent: 'control', label: 'Fetch sources', start: 0, duration: 4000 },
  { id: 'read', agent: 'reader', label: 'Read pages', start: 3000, duration: 6000, from: 'fetch' },
  { id: 'write', agent: 'writer', label: 'Write summary', start: 10000, duration: 5000, from: 'read' },
]

const currentTime = ref(8000)
const playing = ref(false)
let frame = 0
let last = 0

function step(now) {
  const delta = now - last
  last = now
  currentTime.value = Math.min(RANGE_END, Math.round(currentTime.value + delta))
  if (currentTime.value >= RANGE_END) {
    playing.value = false
    return
  }
  frame = requestAnimationFrame(step)
}

function stop() {
  cancelAnimationFrame(frame)
  frame = 0
  playing.value = false
}

function play() {
  if (playing.value) {
    stop()
    return
  }
  if (currentTime.value >= RANGE_END) {
    currentTime.value = 0
  }
  playing.value = true
  last = performance.now()
  frame = requestAnimationFrame(step)
}

function reset() {
  stop()
  currentTime.value = 0
}

onUnmounted(stop)
</script>

<template>
  <PStack direction="vertical" gap="3">
    <PSubagents v-model:current-time="currentTime" :data="tasks" />
    <div class="flex items-center gap-2">
      <PButton size="sm" @click="play">{{ playing ? 'Pause' : 'Play' }}</PButton>
      <PButton size="sm" @click="reset">Reset</PButton>
      <span class="text-xs text-foreground-secondary tabular-nums">Cursor: {{ currentTime }} ms</span>
    </div>
  </PStack>
</template>
```

## Custom

`#task`, `#lane`, `#axis`, `#header`, `#footer` and `#empty` replace region content; extra task fields reach `#task`.

```vue demo
<script setup>
const agents = [
  { id: 'control', label: 'Orchestrator', role: 'orchestrator' },
  { id: 'worker', label: 'Worker', role: 'agent' },
]

const tasks = [
  { id: 'assign', agent: 'control', label: 'Assign', start: 0, duration: 2000 },
  {
    id: 'research',
    agent: 'worker',
    label: 'Research',
    start: 1500,
    duration: 3500,
    from: 'assign',
    owner: 'Ops',
  },
]
</script>

<template>
  <PSubagents :agents="agents" :data="tasks">
    <template #lane="{ agent }">
      <span class="text-[10px] font-medium text-foreground-secondary">{{ agent.label }}</span>
    </template>
    <template #task="{ task }">
      <span class="truncate text-xs">{{ task.label }}</span>
      <span v-if="task.owner" class="truncate text-xs text-foreground-secondary">
        · {{ task.owner }}
      </span>
    </template>
  </PSubagents>
</template>
```

## Empty

```vue demo
<template>
  <PSubagents :data="[]" empty-text="No handoffs yet" />
</template>
```

## Long Range

Long ranges auto-scale to scroll horizontally, idle gaps fold into fixed-width breaks (showing their duration), and bars keep at least 10px width.

```vue demo
<script setup>
const MINUTE = 60_000
const HOUR = 60 * MINUTE

const agents = [
  { id: 'user', label: 'You', role: 'user' },
  { id: 'control', label: 'Orchestrator', role: 'orchestrator' },
  { id: 'worker', label: 'Worker', role: 'agent' },
]

const tasks = [
  { id: 'brief', agent: 'user', label: 'Brief', start: 0, duration: 5 * MINUTE },
  {
    id: 'crawl',
    agent: 'worker',
    label: 'Crawl site',
    start: 10 * MINUTE,
    duration: 3 * HOUR + 50 * MINUTE,
    from: 'brief',
  },
  {
    id: 'sync',
    agent: 'control',
    label: 'Sync index',
    start: 3 * HOUR,
    duration: 10 * MINUTE,
    from: 'brief',
  },
  {
    id: 'audit',
    agent: 'control',
    label: 'Audit',
    start: 20 * HOUR,
    duration: 2 * HOUR,
    from: 'sync',
  },
  {
    id: 'publish',
    agent: 'control',
    label: 'Publish',
    start: 23 * HOUR + 55 * MINUTE,
    duration: 5 * MINUTE,
    from: ['crawl', 'audit'],
  },
  { id: 'ping', agent: 'control', label: 'Ping', start: 1 * HOUR, duration: 10_000 },
]
</script>

<template>
  <PSubagents :agents="agents" :data="tasks" />
</template>
```

## Overview

`mode="overview"` fits the whole range into the viewport; the cursor sits at its time position and drags directly.

```vue demo
<script setup>
import { ref } from 'vue'

const mode = ref('overview')
const currentTime = ref(6000)
const tasks = [
  { id: 'fetch', agent: 'control', label: 'Fetch sources', start: 0, duration: 4000 },
  { id: 'read', agent: 'reader', label: 'Read pages', start: 3000, duration: 6000, from: 'fetch' },
  { id: 'write', agent: 'writer', label: 'Write summary', start: 10000, duration: 5000, from: 'read' },
]
</script>

<template>
  <PStack direction="vertical" gap="3">
    <PSubagents v-model:current-time="currentTime" :mode="mode" :data="tasks" />
    <PButton size="sm" @click="mode = mode === 'overview' ? 'scroll' : 'overview'">
      {{ mode === 'overview' ? 'Scroll mode' : 'Overview mode' }}
    </PButton>
  </PStack>
</template>
```

## Keyboard

| Key | Action |
| --- | --- |
| `ArrowLeft` / `ArrowRight` | On a task: move to the previous or next task and select it. On the cursor: step the time by one tick while the content scrolls beneath it. |
| `ArrowUp` / `ArrowDown` | Same as Left and Right. |
| `Home` / `End` | Move to the first or last task, or to the near or far end of the timeline. |
| `Escape` | Clear the selected task. |
| `Enter` / `Space` | Activate the focused handoff. |

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| agents | `SubagentsAgent[]` | `[]` | The lanes, in stacking order. A lane a task names but this omits is added after them. |
| data | `SubagentsTask[]` | `[]` | The tasks, each on one lane and connected by its `from` references. |
| heading | `ComponentText` | - | Heading shown in the default header bar. Pass `''` to hide the header. |
| model-value | `ComponentValue \| null` | - | The selected task's id. Pass it to control the selection. |
| default-value | `ComponentValue \| null` | `null` | The task selected at first, when uncontrolled. |
| current-time | `number \| null` | - | Where the cursor sits in milliseconds. `undefined` leaves it uncontrolled; `null` hides it. |
| default-current-time | `number \| null` | `null` | Where the cursor sits at first, when uncontrolled. |
| scrubbable | `boolean` | `true` | Whether the cursor can be dragged, focused and stepped with the keyboard. |
| range | `[number, number]` | - | The stretch of time the axis shows. Defaults to the range of every task. |
| fold-gaps | `boolean \| number` | `true` | Folds idle gaps longer than 10% of the range (`true`) or this many milliseconds (`number`); `false` keeps the plain time scale. Gaps next to an isolated point task stay unfolded. |
| mode | `SubagentsMode` | `'scroll'` | `scroll` auto-scales active segments for horizontal scrolling with a center-fixed cursor; `overview` fits the range to the viewport with a time-positioned cursor. |
| max-ticks | `number` | `5` | The most ticks the axis shows. Ticks fall on round times, so it may show fewer. |
| time-format | `(time: number) => string` | - | How times read, when they need a format of their own. |
| lane-height | `number` | `44` | The height of one lane, in pixels. |
| animated | `boolean` | `true` | Whether the cursor and bars ease as their values change. |
| empty-text | `ComponentText` | `''` | Shown when `data` holds no task. |

## Events

| Name | Type | Description |
| --- | --- | --- |
| update:model-value | `(value: ComponentValue \| null) => void` | Emitted when the selected task changes. |
| update:current-time | `(value: number \| null) => void` | Emitted when the cursor moves. |
| change | `(value: ComponentValue \| null, details: ChangeDetails<SubagentsChangeReason>) => void` | Emitted when the selection wants to change, before it is written. |
| time-change | `(value: number \| null, details: ChangeDetails<SubagentsTimeChangeReason>) => void` | Emitted when the cursor moves, from a press, drag, key or `setCurrentTime()`. |
| task-click | `(task: SubagentsTask, event: MouseEvent) => void` | Emitted when a task is pressed. |
| handoff-click | `(handoff: SubagentsHandoff, event: Event) => void` | Emitted when a handoff connection is pressed. |

## Slots

| Name | Description |
| --- | --- |
| header | Content above the axis. Slot props: `stats`, `ticks`, `range`, `currentTime`. |
| axis | Replaces the time axis. Slot props: `ticks`, `range`, `currentTime`. |
| lane | One lane's dot or icon, name and description in the gutter. Slot props: `agent`, `index`. |
| task | One task bar's content. Slot props: `task`, `agent`, `selected`, `highlighted`, `progress`. |
| footer | Content below the graph. Slot props: `stats`, `range`, `currentTime`, `selectedTask`. |
| empty | Shown when `data` holds no task. |

## Methods

| Name | Type | Description |
| --- | --- | --- |
| focus | `() => void` | Focus the cursor when it is shown. |
| selectTask | `(id: ComponentValue \| null) => void` | Select a task, or pass `null` to clear the selection. |
| setCurrentTime | `(time: number \| null) => void` | Move the cursor, clamped to the range; `null` hides it. |
| getHandoffs | `() => SubagentsHandoff[]` | The connections derived from `data`. |
