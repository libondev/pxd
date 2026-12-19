# Divider

Visually or semantically separates content.

## Default

```vue demo
<script setup>
import { ref } from 'vue'

const direction = ref('horizontal')
</script>

<template>
  <PSegmented v-model="direction">
    <PSegmentedItem value="horizontal">Horizontal</PSegmentedItem>
    <PSegmentedItem value="vertical">Vertical</PSegmentedItem>
  </PSegmented>

  <div class="mt-2 flex gap-2 text-sm" :class="{ 'flex-row items-center': direction === 'vertical', 'flex-col': direction === 'horizontal' }">
    <div>One</div>

    <PDivider :direction="direction" />

    <div>Two</div>
  </div>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| direction | `'horizontal' \| 'vertical'` | `vertical` | Axis of the dividing line; vertical matches the text flow |
