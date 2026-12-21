# Disclosure

A `<details>` disclosure with the card and inline row chrome shared by the AI components.

## Default

```vue demo
<template>
  <PDisclosure>
    <template #header>
      <span>Details</span>
    </template>

    <p class="m-0 text-foreground-secondary">
      The summary row carries the chevron, the content area opens below it.
    </p>
  </PDisclosure>
</template>
```

## Simple

`variant="simple"` drops the card background, border and header padding, so the disclosure sits inline like `PReasoning`.

```vue demo
<template>
  <PDisclosure variant="simple" :expand="false">
    <template #header>
      <span>Steps</span>
    </template>

    <p class="m-0">One step per line.</p>
  </PDisclosure>
</template>
```

## Plain

`variant="plain"` adds no chrome of its own; `summaryClass` and `contentClass` style the summary and the content.

```vue demo
<template>
  <PDisclosure
    variant="plain"
    summary-class="ps-3 p-2 rounded-lg font-medium"
    content-class="p-3 border-t"
  >
    <template #header>
      <span>Question</span>
    </template>

    <p class="m-0 text-foreground-secondary">Starts closed when expand is false.</p>
  </PDisclosure>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| variant | `'default' \| 'simple' \| 'plain'` | `default` | Chrome preset: a card, an inline row, or none |
| expand | `boolean` | `true` | Expanded state, applied whenever the value changes |
| unmount | `boolean` | `false` | Removes the content from the DOM after the collapse transition ends |
| summaryClass | `ComponentClass` | - | Classes merged onto the summary |
| contentClass | `ComponentClass` | - | Classes merged onto the content of the chosen variant |

## Events

| Name | Type | Description |
| --- | --- | --- |
| update:expand | `(open: boolean) => void` | Emitted whenever the open state changes. |

## Slots

| Name | Description |
| --- | --- |
| header | Summary content before the toggle. Slot props: `isOpen`. |
| toggle | Replaces the chevron. Slot props: `isOpen`. |
| default | Content. Slot props: `isOpen`, `contentClass`. |
