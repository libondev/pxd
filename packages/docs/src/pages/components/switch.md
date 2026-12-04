# Switch

Choose between a set of options.

## Default

```vue demo
<script setup>
import { ref } from 'vue'

const modelValue = ref('1')
</script>

<template>
  <PStack align="center">
    <PSwitch v-model="modelValue" size="sm">
      <PSwitchItem value="1" label="Source" />
      <PSwitchItem value="2">Output</PSwitchItem>
    </PSwitch>

    <PSwitch v-model="modelValue" size="md">
      <PSwitchItem value="1" label="Source" />
      <PSwitchItem value="2">Output</PSwitchItem>
    </PSwitch>

    <PSwitch v-model="modelValue" size="lg">
      <PSwitchItem value="1" label="Source" />
      <PSwitchItem value="2">Output</PSwitchItem>
    </PSwitch>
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
  <PSwitch v-model="modelValue" :options="options" />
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
    <PSwitch v-model="modelValue" :options="options1" disabled />
    <PSwitch v-model="modelValue" :options="options2" />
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
  <PSwitch v-model="modelValue" :options="options" full-width />
</template>
```

## Tooltip

```vue demo
<script setup>
import { ref } from 'vue'

const modelValue = ref('1')
</script>

<template>
  <PSwitch v-model="modelValue">
    <PTooltip content="View source" desktop-only>
      <PSwitchItem value="1" label="Source" />
    </PTooltip>

    <PTooltip content="View output" desktop-only>
      <PSwitchItem value="2" label="Output" />
    </PTooltip>
  </PSwitch>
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
| options | `{ label, value, disabled? }[]` | `() => []` | Rendered as `SwitchItem` when the default slot is empty |
| model-value | `string \| number` | `` | Value of the currently selected item |

## Events

| Name | Type | Description |
| --- | --- | --- |
| change | `(value: string \| number, details: ChangeDetails<SwitchChangeReason>) => void` | Emitted when the user selects a different item. |
| update:model-value | `(value: string \| number) => void` | Emitted when the selected value changes. |

## SwitchItem Props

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

## SwitchItem Slots

| Name | Description |
| --- | --- |
| default | Custom item label, falling back to the `label` prop |
