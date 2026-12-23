# Overlay

a floating UI element that renders on top of the main application content to display temporary information, capture user input, or block interaction

## Default

```vue demo
<script setup>
import { ref } from 'vue'

const isVisible = ref(false)

function onClickToClose() {
  isVisible.value = false
}
</script>

<template>
  <PButton @click="isVisible = true">Open</PButton>
  <POverlay v-model="isVisible" @click="onClickToClose" />
</template>
```

## Blurred

When `variant="blurred"` is set, the overlay will be blurred.

```vue demo
<script setup>
import { ref } from 'vue'

const isVisible = ref(false)

function onClickToClose() {
  isVisible.value = false
}
</script>

<template>
  <PButton @click="isVisible = true">Open</PButton>
  <POverlay v-model="isVisible" variant="blurred" @click="onClickToClose" />
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| z-index | `number` | - | Stacking order of the overlay, applied through the `--overlay-index` variable; without it the overlay takes the next order above every open layer |
| variant | `'default' \| 'blurred' \| 'none'` | - | Backdrop treatment; `blurred` adds a backdrop blur, `none` renders no backdrop at all so only the slotted content is placed |
| model-value | `boolean` | `false` | Whether the overlay is visible |
| close-on-press-escape | `boolean` | `true` | Close the overlay when `Esc` is pressed; while `false` the topmost overlay still swallows `Esc` and does nothing |
| close-on-outside-click | `boolean` | `false` | Close the overlay when the backdrop is clicked |
| lock-scroll-on-visible | `boolean` | `true` | Prevent the page behind the overlay from scrolling |
| to | `string \| HTMLElement` | `'body'` | Element the backdrop and slotted content are teleported into; a layer inside a dialog belongs in that dialog's layer host, where it paints above the dialog and handles `Esc` before it |

## Events

| Name | Type | Description |
| --- | --- | --- |
| click | `(event: PointerEvent) => void` | Emitted when the backdrop is clicked. |
| escape | `(event: KeyboardEvent) => void` | Emitted when Escape is pressed while this overlay is the topmost layer. Call `event.preventDefault()` to keep the overlay open. |
| update:model-value | `(value: boolean) => void` | Emitted with `false` after Escape unless the `escape` handler prevented it, or after a backdrop click when `close-on-outside-click` is set. |

## Slots

| Name | Description |
| --- | --- |
| default | Default slot |
