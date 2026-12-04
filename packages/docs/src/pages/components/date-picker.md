# Date Picker

Select a calendar date or a date range from an input.

## Default

The component inherits from popover and supports all the properties of popover. For details, See: [Popover](/components/popover).

```vue demo
<script setup>
import { ref } from 'vue'

const date = ref('2024-08-15')
</script>

<template>
  <PDatePicker v-model="date" class="max-w-xs" clearable />
</template>
```

## Range

Set `mode="range"` to pick a start and an end. The value is a two-item array, and the input
displays both ends separated by ` - `. Typing follows the same separator, with `label-format`
applied to each side.

The popover stays open after the first press because no value is written until both ends exist.
With the default `close-on-select`, a completed range closes it; set `:close-on-select="false"` to
keep it open.

```vue demo
<script setup>
import { ref } from 'vue'

const range = ref(['2024-08-15', '2024-08-20'])
</script>

<template>
  <PDatePicker v-model="range" mode="range" class="max-w-xs" clearable />
</template>
```

## Presets

`presets` adds shortcuts above the calendar. Each value is parsed with `value-format`: one date in
single mode, or a `[start, end]` pair in range mode.

```vue demo
<script setup>
import { ref } from 'vue'

const today = new Date()
const date = ref()

function daysAgo(days) {
  const date = new Date(today)
  date.setDate(date.getDate() - days)
  return date
}

const presets = [
  { label: 'Today', value: today },
  { label: 'A week ago', value: daysAgo(7) },
]
</script>

<template>
  <PDatePicker v-model="date" :presets="presets" class="max-w-xs" />
</template>
```

```vue demo
<script setup>
import { ref } from 'vue'

const today = new Date()
const range = ref()

function daysAgo(days) {
  const date = new Date(today)
  date.setDate(date.getDate() - days)
  return date
}

const presets = [
  { label: 'Last 7 days', value: [daysAgo(6), today] },
  { label: 'Last 30 days', value: [daysAgo(29), today] },
]
</script>

<template>
  <PDatePicker v-model="range" mode="range" :presets="presets" class="max-w-xs" />
</template>
```

## Formatter

`label-format` controls the input text. `value-format` controls the `v-model` value. Incomplete input such as `2024` is completed to `2024-01-01` when it can be parsed as a year; values that cannot be completed are restored on outside click.

```vue demo
<script setup>
import { ref } from 'vue'

const date1 = ref(Date.now())
const date2 = ref('2024-08-15')
</script>

<template>
  <PStack direction="vertical" gap="2">
    <PText class="mb-2">Value1 formatted: {{ date1 }}</PText>
    <PText class="mb-2">Value2 formatted: {{ date2 }}</PText>

    <PDatePicker
      v-model="date1"
      class="max-w-xs"
      label-format="YYYY/MM/DD"
      value-format="timestamp"
    />
    <PDatePicker
      v-model="date2"
      class="max-w-xs"
      label-format="YYYY/MM/DD"
      value-format="YYYY-MM-DD"
    />
  </PStack>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| mode | `'single' \| 'range'` | `single` | Select one date or a range |
| size | `'sm' \| 'md' \| 'lg'` | - | Size of the text input |
| invalid | `boolean` | - | Render the input in its invalid state |
| disabled | `boolean` | - | Disable the input and block the calendar popover |
| clearable | `boolean` | - | Show a clear button that empties the value |
| close-on-select | `boolean` | `true` | Range mode: close after both ends are chosen |
| presets | `DatePickerPreset[]` | `() => []` | Shortcuts rendered above the calendar; a date in single mode, a pair in range mode |
| model-value | `Date \| string \| number \| [start, end] \| null` | - | Selected date or range, parsed with `value-format` then `label-format` |
| suffix-icon | `boolean` | `true` | Show the calendar icon in the input suffix |
| placeholder | `string` | - | Placeholder text of the input |
| date-disabled | `CalendarDateDisabled` | - | Unavailable dates, forwarded to the calendar |
| label-format | `string` | `YYYY-MM-DD` | Input display format, applied to each side of a range |
| value-format | `string` | `YYYY-MM-DD` | Output format for `v-model`. Use `'timestamp'` or a Day.js format string |

## Events

| Name | Type | Description |
| --- | --- | --- |
| change | `(value: DatePickerValue, details: ChangeDetails<DatePickerChangeReason>) => void` | Emitted when a date or completed range different from the current one is committed, by picking it in the calendar, typing it into the field or clearing the field. |
| update:model-value | `(value: DatePickerValue) => void` | Emitted together with `change` when a date or completed range different from the current one is committed. |

## Slots

| Name | Description |
| --- | --- |
| suffix | Input suffix area. Replaces the default calendar icon. |
