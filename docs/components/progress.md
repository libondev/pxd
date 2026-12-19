# Progress

Display progress relative to a limit or related to a task.

## Default

```vue demo
<script setup>
const value = ref(30)
</script>

<template>
  <PStack>
    <PProgress :model-value="value" size="sm" />
    <PProgress :model-value="value" />
    <PProgress :model-value="value" size="lg" />
  </PStack>
</template>
```

## Indeterminate

Omit `model-value`, or pass `null`, while the amount of work is unknown. The native progress omits
`value`, the wrapper and bar get `data-indeterminate`, and a numeric label is hidden. A custom label
or the default slot still renders.

```vue demo
<template>
  <PStack>
    <PProgress />
    <PProgress>Syncing…</PProgress>
  </PStack>
</template>
```

## Custom min/max

```vue demo
<script setup>
const value = ref(30)
</script>

<template>
  <PProgress :model-value="value" :min="20" :max="40" />
</template>
```

## Dynamic colors

Customize the colors of the display at different stages. Keys are completion percentages, so they stay meaningful when `min` / `max` change. A value below the next key falls back to the previous tier.

```vue demo
<script setup>
const progress = ref(0)

const colors = {
  0: 'var(--color-foreground)',
  25: 'var(--color-red-700)',
  50: 'var(--color-amber-700)',
  75: 'var(--color-pink-700)',
  100: 'var(--color-blue-700)',
}

function increase() {
  if (progress.value < 100) {
    progress.value += 10
  }
}

function decrease() {
  if (progress.value > 0) {
    progress.value -= 10
  }
}
</script>

<template>
  <PProgress :model-value="progress" :colors="colors" show-label />
  <PProgress :model-value="progress" :colors="colors"> {{ progress }} / 100 </PProgress>

  <PStack class="mt-4">
    <PButton variant="primary" @click="increase">Increase</PButton>
    <PButton @click="decrease">Decrease</PButton>
  </PStack>
</template>
```

## Themed

```vue demo
<template>
  <PStack gap="6">
    <PProgress :model-value="80" variant="success" />
    <PProgress :model-value="10" variant="error" />
    <PProgress :model-value="40" variant="warning" />
    <PProgress :model-value="70" variant="secondary" />
  </PStack>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| min | `number` | `0` | Lower bound of the progress range |
| max | `number` | `100` | Upper bound of the progress range |
| size | `'sm' \| 'md' \| 'lg'` | - | Thickness of the track; falls back to the config provider size |
| label | `string \| number` | - | Custom label text replacing the current value |
| show-label | `boolean` | `false` | Show the current value as text |
| variant | `'primary' \| 'error' \| 'warning' \| 'success' \| 'secondary'` | `primary` | Color of the filled bar |
| colors | `Record<string, string>` | - | Threshold-to-color map; the highest key below the value wins |
| model-value | `number \| null` | - | Current progress value, clamped between `min` and `max`; omit or pass `null` for indeterminate |


## Slots

| Name | Description |
| --- | --- |
| default | Default slot |
