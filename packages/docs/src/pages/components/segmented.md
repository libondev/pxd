# Segmented

Choose between a set of options.

## Default

```vue demo
<script setup>
import { ref } from 'vue'

const modelValue = ref('1')
</script>

<template>
  <PStack align="center">
    <PSegmented v-model="modelValue" size="sm">
      <PSegmentedItem value="1" label="Source" />
      <PSegmentedItem value="2">Output</PSegmentedItem>
    </PSegmented>

    <PSegmented v-model="modelValue" size="md">
      <PSegmentedItem value="1" label="Source" />
      <PSegmentedItem value="2">Output</PSegmentedItem>
    </PSegmented>

    <PSegmented v-model="modelValue" size="lg">
      <PSegmentedItem value="1" label="Source" />
      <PSegmentedItem value="2">Output</PSegmentedItem>
    </PSegmented>
  </PStack>
</template>
```

## Options

```vue demo
<script setup>
import { ref } from 'vue'

const modelValue = ref('1')

const options = [
  { label: 'Source', value: '1' },
  { label: 'Output', value: '2' },
]
</script>

<template>
  <PSegmented v-model="modelValue" :options="options" />
</template>
```

## Disabled

```vue demo
<script setup>
import { ref } from 'vue'

const modelValue = ref('1')

const options1 = [
  { label: 'Source', value: '1' },
  { label: 'Output', value: '2' },
]
const options2 = [
  { label: 'Source', value: '1' },
  { label: 'Output', value: '2', disabled: true },
]
</script>

<template>
  <PStack direction="vertical">
    <PSegmented v-model="modelValue" :options="options1" disabled />
    <PSegmented v-model="modelValue" :options="options2" />
  </PStack>
</template>
```

## Full width

```vue demo
<script setup>
import { ref } from 'vue'

const modelValue = ref('1')

const options = [
  { label: 'Source', value: '1' },
  { label: 'Output', value: '2' },
]
</script>

<template>
  <PSegmented v-model="modelValue" :options="options" full-width />
</template>
```

## Tooltip

```vue demo
<script setup>
import { ref } from 'vue'

const modelValue = ref('1')
</script>

<template>
  <PSegmented v-model="modelValue">
    <PTooltip content="View source" desktop-only>
      <PSegmentedItem value="1" label="Source" />
    </PTooltip>

    <PTooltip content="View output" desktop-only>
      <PSegmentedItem value="2" label="Output" />
    </PTooltip>
  </PSegmented>
</template>
```

## Before change

Use `before-change` to decide whether a selection may continue. It receives the target and current
values; return `false` or reject to keep the current selection.

```vue demo
<script setup>
import { ref } from 'vue'

const modelValue = ref('1')
const allowChange = ref(false)

const options = [
  { label: 'Source', value: '1' },
  { label: 'Output', value: '2' },
]

function onBeforeChange() {
  return allowChange.value
}
</script>

<template>
  <PStack direction="vertical" align="start">
    <PSegmented
      v-model="modelValue"
      :options="options"
      :before-change="onBeforeChange"
    />
    <PSwitch v-model="allowChange" active-label="Guard on" inactive-label="Guard off" />
  </PStack>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| disabled | `boolean` | - | Disable every item in the group |
| readonly | `boolean` | - | Keep every item focusable and submitted, but block user changes |
| invalid | `boolean` | - | Set `aria-invalid` on the group |
| full-width | `boolean` | - | Stretch the group to the full width of its container |
| size | `'sm' \| 'md' \| 'lg'` | - | Height of the group, falls back to the config provider size |
| options | `{ label, value, disabled? }[]` | `() => []` | Rendered as `SegmentedItem` when the default slot is empty |
| model-value | `string \| number` | `` | Value of the currently selected item |
| before-change | `ComponentBeforeChange<SegmentedChangeValue>` | - | Receives the target and current values; return `false` or reject to cancel the change |

## Events

| Name | Type | Description |
| --- | --- | --- |
| change | `(value: string \| number, details: ChangeDetails<SegmentedChangeReason>) => void` | Emitted when the user selects a different item. |
| update:model-value | `(value: string \| number) => void` | Emitted when the selected value changes. |

## SegmentedItem Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| label | `string \| number \| null` | - | Item text, overridable by the default slot |
| value | `string \| number` | - | Value written to the model when the item is selected |
| disabled | `boolean` | - | Disable this item only, the group `disabled` also applies |
| readonly | `boolean` | - | Keep this item focusable and submitted, but block user changes; inherited from the group |

## Slots

| Name | Description |
| --- | --- |
| default | Default slot |

## SegmentedItem Slots

| Name | Description |
| --- | --- |
| default | Custom item label, falling back to the `label` prop |
