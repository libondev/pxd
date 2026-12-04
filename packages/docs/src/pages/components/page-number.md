# Page Number

Navigate data that spans multiple pages.

## Default

```vue demo
<script setup>
import { ref } from 'vue'

const page = ref(1)
</script>

<template>
  <PPageNumber v-model="page" :total="200" />
</template>
```

## Page Count

When the server returns the number of pages instead of the number of items, pass `page-count`
instead of `total` and `page-size`. It takes precedence over both.

```vue demo
<script setup>
import { ref } from 'vue'

const page = ref(5)
</script>

<template>
  <PPageNumber v-model="page" :page-count="20" :show-page-size="false" />
</template>
```

A `model-value` outside `1..page-count` is displayed as the first or last page, and the controls
never emit a page outside the range.

## Sizes

```vue demo
<template>
  <PStack direction="vertical">
    <PPageNumber size="sm" :total="200" />
    <PPageNumber size="md" :total="200" />
    <PPageNumber size="lg" :total="200" />
  </PStack>
</template>
```

## Quick Jumper

Use `show-quick-jumper` to let users enter a page number. The value is submitted on Enter or blur.

```vue demo
<script setup>
import { ref } from 'vue'

const page = ref(1)
</script>

<template>
  <PPageNumber v-model="page" :total="200" :page-size="10" show-quick-jumper />
</template>
```

## Disabled

```vue demo
<template>
  <PPageNumber :model-value="3" :total="200" :page-size="10" show-quick-jumper disabled />
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| model-value | `number` | `1` | Current page, supports `v-model` |
| page-size | `number` | `10` | Number of items per page |
| page-count | `number` | - | Total pages, used instead of deriving them from `total` and `page-size`; takes precedence |
| page-size-options | `number[]` | `() => [10, 25, 50, 100]` | Page sizes offered by the size selector |
| total | `number` | `0` | Total number of items |
| disabled | `boolean` | `false` | Disables all page controls |
| show-page-size | `boolean` | `true` | Shows a select for selecting page size |
| show-quick-jumper | `boolean` | `false` | Shows an input for jumping to a page |
| size | `'sm' \| 'md' \| 'lg'` | `configProvider.size` | Size of page controls |

## Events

| Name | Type | Description |
| --- | --- | --- |
| update:pageSize | `(page: number) => void` | Emitted when the page size changes. |
| update:model-value | `(page: number) => void` | Emitted when the page changes. |
