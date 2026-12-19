# Calendar

Display and select one date, a range, or several dates.

## Default

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref(Date.now())
</script>

<template>
  <PCalendar v-model="value" />
</template>
```

## Range

Set `mode="range"` to choose a start and then an end. Moving the pointer or focus previews the
unfinished range, and the value is written once both ends exist. A date before the start becomes
the new start, and `Escape` cancels an unfinished range.

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref()
</script>

<template>
  <p>value: {{ value }}</p>
  <PCalendar v-model="value" mode="range" />
</template>
```

## Multiple

Set `mode="multiple"` to toggle dates independently. The value is a sorted array.

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref([])
</script>

<template>
  <p>value: {{ value }}</p>
  <PCalendar v-model="value" mode="multiple" />
</template>
```

## Range Limits

`min-days` and `max-days` count both ends. Dates that cannot end the current range are dimmed and
ignored, so the start stays available for another end.

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref()
</script>

<template>
  <PCalendar v-model="value" mode="range" :min-days="3" :max-days="10" />
</template>
```

## Two Months

Set `:months="2"` to show two consecutive months. Each date appears once; duplicates in the
neighbouring grid render as empty cells.

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref()
</script>

<template>
  <PCalendar v-model="value" mode="range" :months="2" />
</template>
```

Use `page-by` to choose what the previous and next buttons move: `month` advances one month and
keeps one visible month in common, while `page` advances the full number of visible months.

## Deselectable

In single mode, `deselectable` lets a second press on the selected date clear it.

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref(Date.now())
</script>

<template>
  <PCalendar v-model="value" deselectable />
</template>
```

## Custom Content

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref(Date.now())
</script>

<template>
  <PCalendar v-model="value">
    <template #item="{ date }">
      <span>{{ date }}</span>

      <span v-if="date === 1" class="ml-1 text-xs font-medium text-red-900">New</span>
    </template>
  </PCalendar>
</template>
```

## Disabled Dates

`date-disabled` accepts a predicate over the date timestamp.

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref(Date.now())

function dateDisabled(timestamp) {
  return new Date(timestamp).getDay() === 0
}
</script>

<template>
  <PCalendar v-model="value" :date-disabled="dateDisabled" />
</template>
```

## Unavailable Matchers

`date-disabled` also accepts a single date, an array, or a matcher object:

- `{ weekday: [0, 6] }` disables those weekdays, zero is Sunday.
- `{ from, to }` disables an inclusive range.
- `{ before }` and `{ after }` disable dates strictly before or after a date.
- A date, number or string disables that exact day.

Array entries are ORed, while fields inside one object are ANDed. `min` and `max` set inclusive
outer bounds and also stop month and year navigation from moving past them.

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref(new Date(2024, 7, 15))
const unavailable = [
  { weekday: [0, 6] },
  { from: '2024-08-10', to: '2024-08-15' },
]
</script>

<template>
  <PCalendar v-model="value" :date-disabled="unavailable" />
</template>
```

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref(new Date())
const min = new Date()
const max = new Date()

min.setDate(min.getDate() - 7)
max.setDate(max.getDate() + 7)
</script>

<template>
  <PCalendar v-model="value" :min="min" :max="max" />
</template>
```

## Formatter

Use `value-format` to control the data written back to `v-model`. Pass `'timestamp'` to emit numbers,
or any Day.js format string. Range values contain two formatted dates; multiple values are an array.

```vue demo
<script setup>
import { ref } from 'vue'

const value1 = ref(Date.now())
const value2 = ref('2024-08-15')
</script>

<template>
  <PStack direction="vertical" gap="4">
    <div class="w-full">
      <PText class="mb-2">Value formatted: {{ value1 }}</PText>
      <PCalendar v-model="value1" value-format="timestamp" />
    </div>
    <div class="w-full">
      <PText class="mb-2">Value formatted: {{ value2 }}</PText>
      <PCalendar v-model="value2" value-format="YYYY-MM-DD" />
    </div>
  </PStack>
</template>
```

## Compact

Use a compact layout for narrow containers or picker panels.

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref(Date.now())
</script>

<template>
  <div class="max-w-max max-sm:mx-auto">
    <PCalendar v-model="value" compact />
  </div>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| mode | `'single' \| 'range' \| 'multiple'` | `single` | Selection mode |
| default-value | `number \| string \| Date \| (number \| string \| Date)[] \| null` | `null` | Default selected date, range pair, or dates |
| model-value | `number \| string \| Date \| (number \| string \| Date)[] \| null` | - | Selected date, range pair, or dates |
| value-format | `string` | `'YYYY-MM-DD'` | Output format for `v-model`. Use `'timestamp'` or a Day.js format string |
| months | `1 \| 2` | `1` | Number of visible months |
| page-by | `'month' \| 'page'` | `month` | Step of the previous and next month buttons when two months are visible |
| min | `number \| string \| Date` | - | Earliest selectable date, inclusive; earlier dates are disabled and navigation stops at its month |
| max | `number \| string \| Date` | - | Latest selectable date, inclusive; later dates are disabled and navigation stops at its month |
| min-days | `number` | - | Shortest selectable range, counting both ends |
| max-days | `number` | - | Longest selectable range, counting both ends |
| deselectable | `boolean` | `false` | Clear a single selection by pressing the selected date again |
| date-disabled | `CalendarDateDisabled` | - | A date, matcher object/array, or predicate deciding which dates are unavailable |
| compact | `boolean` | `false` | Use a compact layout for narrow containers |

## Events

| Name | Type | Description |
| --- | --- | --- |
| panel-change | `(info: CalendarPanelInfo) => void` | Emitted when the visible month or year of the panel changes. |
| change | `(value: number \| string \| Date \| (number \| string \| Date)[] \| null, details: ChangeDetails<CalendarChangeReason>) => void` | Emitted when a date is committed: a single value, two values for a range, or the array for multiple. |
| update:model-value | `(value: number \| string \| Date \| (number \| string \| Date)[] \| null) => void` | Emitted when the selection changes. |

## Slots

| Name | Description |
| --- | --- |
| item | Content rendered inside each date. Slot props: `{ year, month, date, timestamp, isSelected, inRange, rangeInvalid }`. |
| header | Month header, rendered once per visible month. Slot props: `{ year, month }`. |
