# Code Snippet

Display a snippet of copyable code for the command line.

## Default

```vue demo
<script setup>
import confetti from 'canvas-confetti'

const onCopied = () => {
  confetti()
}
</script>

<template>
  <PStack direction="vertical">
    <PCodeSnippet text="npm install pxd" @copy="onCopied" size="sm" />
    <PCodeSnippet text="npm install pxd" @copy="onCopied" size="md" />
    <PCodeSnippet text="npm install pxd" @copy="onCopied" size="lg" />
  </PStack>
</template>
```

## Multi line

```vue demo
<script setup>
const text = ['cd my-project', 'npm install pxd', 'npm run dev']
</script>

<template>
  <PCodeSnippet :text="text" class="w-[300px]" />
</template>
```

## Prompt

```vue demo
<template>
  <PStack direction="vertical">
    <PCodeSnippet text="npm install pxd" class="w-[300px]" :prompt="false" />
    <PCodeSnippet text="npm install pxd" class="w-[300px]" prompt="# " />
    <PCodeSnippet text="npm install pxd" class="w-[300px]" prompt="\ " />
  </PStack>
</template>
```

## Variants

```vue demo
<template>
  <PStack direction="vertical">
    <PCodeSnippet text="npm install pxd" class="w-[300px]" variant="primary" />
    <PCodeSnippet text="npm install pxd" class="w-[300px]" variant="inverted" />
    <PCodeSnippet text="npm install pxd" class="w-[300px]" variant="success" />
    <PCodeSnippet text="npm install pxd" class="w-[300px]" variant="error" />
    <PCodeSnippet text="npm install pxd" class="w-[300px]" variant="warning" />
    <PCodeSnippet text="npm install pxd" class="w-[300px]" variant="ghost" />
    <PCodeSnippet text="npm install pxd" class="w-[300px]" variant="secondary" />
  </PStack>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| text | `string \| string[]` | - | Command text to display, one line per array item |
| size | `'sm' \| 'md' \| 'lg'` | - | CodeSnippet size, falls back to the config provider size |
| prompt | `boolean \| string` | `$ ` | Shell prompt prefix, `false` hides it and a string sets the text |
| copy-btn | `'always' \| 'hover' \| 'hidden'` | `always` | Display copy button appropriately |
| variant | `'default' \| 'primary' \| 'error' \| 'warning' \| 'success' \| 'ghost' \| 'secondary'` | `default` | Color scheme |

## Events

| Name | Type | Description |
| --- | --- | --- |
| copy | `(text: string) => void` | Emitted after the copy button has written the snippet text to the clipboard. |
| error | `(error: unknown) => void` | Emitted when copying the snippet text fails. |
