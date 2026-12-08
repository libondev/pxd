# Tag

A label that emphasizes an element that requires attention, or helps categorize with other similar elements.

## Default

```vue demo
<template>
  <PStack class="capitalize" gap="2">
    <PTag variant="pill">pill</PTag>
    <PTag variant="primary">primary</PTag>
    <PTag variant="secondary">secondary</PTag>
    <PTag variant="gray">gray</PTag>
    <PTag variant="blue">blue</PTag>
    <PTag variant="purple">purple</PTag>
    <PTag variant="amber">amber</PTag>
    <PTag variant="red">red</PTag>
    <PTag variant="pink">pink</PTag>
    <PTag variant="green">green</PTag>
    <PTag variant="teal">teal</PTag>
    <PTag variant="inverted">inverted</PTag>
    <PTag variant="vue">vue</PTag>
    <PTag variant="trial">trial</PTag>
    <PTag variant="turborepo">turborepo</PTag>
  </PStack>

  <PStack class="mt-2 capitalize" gap="2">
    <PTag variant="gray-subtle">gray-subtle</PTag>
    <PTag variant="blue-subtle">blue-subtle</PTag>
    <PTag variant="purple-subtle">purple-subtle</PTag>
    <PTag variant="amber-subtle">amber-subtle</PTag>
    <PTag variant="red-subtle">red-subtle</PTag>
    <PTag variant="pink-subtle">pink-subtle</PTag>
    <PTag variant="green-subtle">green-subtle</PTag>
    <PTag variant="teal-subtle">teal-subtle</PTag>
  </PStack>
</template>
```

## Shape

```vue demo
<template>
  <PStack align="center">
    <PTag shape="default">Default</PTag>
    <PTag shape="square">Square</PTag>
    <PTag shape="rounded">Rounded</PTag>
  </PStack>
</template>
```

## Sizes

```vue demo
<template>
  <PStack align="center">
    <PTag size="sm">Small</PTag>
    <PTag>Medium</PTag>
    <PTag size="lg">Large</PTag>
  </PStack>
</template>
```

## Closeable

```vue demo
<script setup>
function onClose() {
  console.log('close')
}
</script>

<template>
  <PStack align="center">
    <PTag variant="pill" closeable @close="onClose" size="sm">Small</PTag>
    <PTag variant="pill" closeable @close="onClose">Medium</PTag>
    <PTag variant="pill" closeable @close="onClose" size="lg">Large</PTag>
  </PStack>
</template>
```

## With Icons

```vue demo
<script setup>
import IconShield from '@tabler/icons-vue/icons/IconShield'
</script>

<template>
  <PStack align="center">
    <PTag size="sm">
      <template #prefix>
        <IconShield class="size-em" />
      </template>
      Tag
    </PTag>

    <PTag>
      <template #prefix>
        <IconShield class="size-em" />
      </template>
      Tag
    </PTag>

    <PTag size="lg">
      <template #prefix>
        <IconShield class="size-em" />
      </template>
      Tag
    </PTag>
  </PStack>
</template>
```

## As

```vue demo
<template>
  <PTag as="RouterLink" to="/components/tag"> pill </PTag>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| as | `string \| object` | `span` | Element or component rendered as the tag |
| size | `'sm' \| 'md' \| 'lg'` | - | Tag size, falls back to the config provider size |
| shape | `ComponentShape` | `default` | Corner shape: `default`, `square` or `rounded` |
| variant | `TagVariant` | `pill` | Visual style, `pill`, solid or `-subtle` colors, `inverted` and branded gradients |
| closeable | `boolean` | - | Render a close button that emits the `close` event |

## Events

| Name | Type | Description |
| --- | --- | --- |
| close | `(event: Event) => void` | Emitted when the close button is clicked. |

## Slots

| Name | Description |
| --- | --- |
| default | Default slot |
| prefix | Content rendered before the tag label |
