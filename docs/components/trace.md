# Trace

Show spans that share one time axis — network requests, an OpenTelemetry trace, the steps of a build — as rows you open and close.

## Default

Each span carries a `value`, a `label`, and a `start` and a `duration` in milliseconds. The axis runs from the earliest start to the latest end unless `range` narrows it.

```vue demo
<script setup>
const requests = [
  { value: 'document', label: 'GET /', start: 0, duration: 182 },
  { value: 'font', label: 'GET /font.woff2', start: 40, duration: 96 },
  { value: 'css', label: 'GET /app.css', start: 120, duration: 240 },
  { value: 'js', label: 'GET /app.js', start: 130, duration: 480 },
]
</script>

<template>
  <PTrace :data="requests" />
</template>
```

## Nested Spans

A span with `children` opens and closes: by its arrow, by `Right` and `Left` on its row, or through `expanded-keys`. Rows that show carry `aria-level`, `aria-posinset` and `aria-setsize` from the data, not from what the page happens to render.

```vue demo
<script setup>
const trace = [
  {
    value: 'checkout',
    label: 'POST /checkout',
    start: 0,
    duration: 920,
    children: [
      { value: 'auth', label: 'auth.verify', start: 12, duration: 64 },
      {
        value: 'cart',
        label: 'cart.load',
        start: 80,
        duration: 310,
        children: [
          { value: 'carts', label: 'db.query carts', start: 96, duration: 140 },
          { value: 'prices', label: 'pricing.quote', start: 240, duration: 136 },
        ],
      },
      { value: 'gateway', label: 'gateway.capture', start: 540, duration: 310 },
    ],
  },
]
</script>

<template>
  <PTrace :data="trace" :default-expanded-keys="['checkout']" />
</template>
```

## Columns

`columns` adds cells between a span's name and its axis. Any other field on a span is available to the `cell` slot, so a status or a size needs no separate prop.

```vue demo
<script setup>
const requests = [
  {
    value: 'document',
    label: 'GET /',
    start: 0,
    duration: 182,
    status: '200',
    size: '12.4 kB',
    children: [
      { value: 'js', label: 'app.js', start: 130, duration: 480, status: '200', size: '94.1 kB' },
      { value: 'missing', label: 'hero.png', start: 220, duration: 60, status: '404', size: '—' },
    ],
  },
]

const columns = [
  { key: 'status', label: 'Status', width: '5rem' },
  { key: 'size', label: 'Size', width: '6rem' },
]
</script>

<template>
  <PTrace :data="requests" :columns="columns" :default-expanded-keys="['document']">
    <template #cell="{ column, span }">
      <span :class="span.status === '404' ? 'text-red-700' : 'text-foreground-secondary'">
        {{ span[column.key] }}
      </span>
    </template>
  </PTrace>
</template>
```

## Zoom

`range` sets the stretch of time the axis shows. Bars outside it shrink to the edge they fall past.

```vue demo
<script setup>
import { ref } from 'vue'

const requests = [
  { value: 'document', label: 'GET /', start: 0, duration: 182 },
  { value: 'css', label: 'app.css', start: 120, duration: 240 },
  { value: 'js', label: 'app.js', start: 130, duration: 480 },
]

const range = ref([0, 620])
</script>

<template>
  <PStack direction="vertical" gap="4">
    <PRadioGroup v-model="range" variant="button">
      <PRadio :value="[0, 620]">Whole trace</PRadio>
      <PRadio :value="[100, 300]">First 200ms</PRadio>
    </PRadioGroup>

    <PTrace :data="requests" :range="range" />
  </PStack>
</template>
```

## Long Traces

`virtual` renders only the rows near the viewport. With nesting on, `data` still describes the whole trace, so screen readers hear the level and position of every row.

`height` is required with `virtual`: without a measurable viewport the trace renders no row at all.

```vue demo
<script setup>
const requests = Array.from({ length: 400 }, (_, index) => ({
  value: `request-${index}`,
  label: `Request ${index + 1}`,
  start: index * 4,
  duration: 20 + (index % 7) * 6,
}))
</script>

<template>
  <PTrace :data="requests" virtual :height="320" :item-size="32" />
</template>
```

## Controlled

| Prop | Shape | Event |
| --- | --- | --- |
| `model-value` | One span's value, or `null`. | `update:model-value` |
| `expanded-keys` | The values of the open spans. | `update:expanded-keys` |

`change` carries the next value and a `details` object whose `cancel()` refuses the write, so the selection stays where it was:

```vue
<PTrace :data="trace" :model-value="selected" @change="(value, details) => keep(value, details)" />
```

Call `expand()`, `collapse()` or `reveal()` on the component through a template ref to drive it from outside.

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| data | `TraceSpan[]` | `[]` | The spans. Nested ones show only while their parent is expanded. |
| columns | `TraceColumn[]` | `[]` | The cells between a span's name and its axis. |
| model-value | `ComponentValue \| null` | `null` | The selected span. Pass it to control the selection. |
| default-value | `ComponentValue \| null` | `null` | The span selected at first, when uncontrolled. |
| expanded-keys | `ComponentValue[]` | - | The spans whose children show. Pass it to control them. |
| default-expanded-keys | `ComponentValue[]` | `[]` | The spans expanded at first, when uncontrolled. |
| range | `[number, number]` | - | The stretch of time the axis shows. Defaults to the range of every span. |
| max-ticks | `number` | `6` | The most ticks the axis shows. |
| time-format | `(time: number) => string` | - | How times read, when they need a format of their own. |
| bar-label | `(span: TraceSpan, details: TraceBarLabelDetails) => string` | - | What a span's bar says to a screen reader. |
| name-label | `ComponentText` | `''` | The name of the first column, above the spans' names. |
| virtual | `boolean` | `false` | Render only the rows in view. |
| item-size | `number` | `32` | The height each row is estimated at, before it is measured. |
| over-scan | `number` | `4` | How many rows beyond the viewport stay rendered. |
| height | `number \| string` | - | The height of the scrolling area. Required by `virtual`. |
| loading | `boolean` | `false` | Whether the spans are being fetched. |
| empty-text | `ComponentText` | `''` | Shown when the trace holds no span. |
| row-class | `ComponentClass` | - | Merged onto every row. |
| cell-class | `ComponentClass` | - | Merged onto every cell, the name cell included. |

## Events

| Name | Type | Description |
| --- | --- | --- |
| update:model-value | `(value: ComponentValue \| null) => void` | Emitted when the selected span changes. |
| update:expanded-keys | `(value: ComponentValue[]) => void` | Emitted when the spans that show their children change. |
| change | `(value: ComponentValue \| null, details: ChangeDetails<TraceChangeReason>) => void` | Emitted when the selection wants to change, before it is written. |
| expand | `(span: TraceSpan) => void` | Emitted when a span opens, from its arrow or `expand()`. |
| collapse | `(span: TraceSpan) => void` | Emitted when a span closes, from its arrow or `collapse()`. |
| row-click | `(span: TraceSpan, event: MouseEvent) => void` | Emitted when a row is pressed. |

## Slots

| Name | Description |
| --- | --- |
| row | Replaces a whole row. Slot props: `span`, `row`, `placement`. |
| label | Replaces a span's name. Slot props: `span`, `row`. |
| cell | One column's cell. Slot props: `column`, `span`, `row`. |
| column-header | One column's header. Slot props: `column`. |
| name-header | The header above the spans' names. |
| axis | Replaces the time axis. Slot props: `ticks`, `range`. |
| empty | Shown when the trace holds no span. |

## Methods

| Name | Type | Description |
| --- | --- | --- |
| focus | `() => void` | Focus the grid. |
| setValue | `(key: ComponentValue \| null) => void` | Select a span. |
| setExpandedKeys | `(next: ComponentValue[]) => void` | Replace the spans that show their children. |
| isExpanded | `(key: ComponentValue) => boolean` | Whether a span shows its children. |
| expand | `(key: ComponentValue) => void` | Open a span. |
| collapse | `(key: ComponentValue) => void` | Close a span. |
| toggle | `(key: ComponentValue) => void` | Open a closed span, or close an open one. |
| expandAll | `() => void` | Open every span with children. |
| collapseAll | `() => void` | Close every span. |
| reveal | `(key: ComponentValue) => void` | Open a span's ancestors and make its row active. |
| scrollToIndex | `(index: number) => void` | Bring a row into view. |
| getVisibleKeys | `() => ComponentValue[]` | The values of the rows that show. |

## Keyboard

The grid is one tab stop. `aria-activedescendant` names the row or cell the keyboard is on.

| Key | Action |
| --- | --- |
| `ArrowDown` / `ArrowUp` | Move between rows, keeping the column. |
| `ArrowRight` | Open a closed span, then walk into its cells. |
| `ArrowLeft` | Leave the cells, close an open span, then climb to the parent. |
| `Home` / `End` | Move to the first or last row. With `Ctrl` held, keep the cell the keyboard is on. |
| `PageDown` / `PageUp` | Move a page of rows. |
| `Enter` / `Space` | Select the row. |
| Any letter | Move to the next row whose label starts with the typed text. |

Keys inside a row's own control, like a link, stay that control's.
