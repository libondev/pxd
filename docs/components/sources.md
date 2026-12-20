# Sources

Show the pages an AI reply drew on as one collapsible line that opens into a link for each source.

## Default

```vue demo
<script setup>
const sources = [
  { title: 'Vue 3.3 release notes', url: 'https://blog.vuejs.org/posts/vue-3-3' },
  { title: 'Tailwind CSS v4.0', url: 'https://tailwindcss.com/blog/tailwindcss-v4' },
  { title: 'Vue Router', url: 'https://router.vuejs.org/' },
]
</script>

<template>
  <PSources :data="sources" />
</template>
```

## Simple

`variant="simple"` drops the card background, border and trigger padding, so sources sit inline like `PReasoning`.

```vue demo
<script setup>
const sources = [
  { title: 'Vue 3.3 release notes', url: 'https://blog.vuejs.org/posts/vue-3-3' },
  { title: 'Tailwind CSS v4.0', url: 'https://tailwindcss.com/blog/tailwindcss-v4' },
]
</script>

<template>
  <PSources variant="simple" :expand="false" :data="sources" />
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| data | `SourcesData` | - | Sources shown as one link per row |
| variant | `'default' \| 'simple'` | `default` | `simple` drops the card background, border and trigger padding |
| expand | `boolean` | `true` | Expanded state, applied whenever the value changes |
