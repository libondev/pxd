# Textarea

Retrieve multi-line user input.

## Default

```vue demo
<template>
  <PTextarea
    rows="4"
    placeholder="Please enter your text here..."
  />
</template>
```

## Disabled

```vue demo
<template>
  <PTextarea
    disabled
    rows="4"
    placeholder="Please enter your text here..."
  />
</template>
```

## Invalid

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref(
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
)
</script>

<template>
  <PStack gap="12" direction="vertical">
    <PTextarea v-model="value" size="xs" invalid />
    <PTextarea v-model="value" size="sm" invalid />
    <PTextarea v-model="value" size="md" invalid />
    <PTextarea v-model="value" size="lg" invalid />
  </PStack>
</template>
```

## Word Limit

```vue demo
<script setup>
import { ref } from 'vue'

const insideValue = ref('Hello')
const outsideValue = ref('Hello')
</script>

<template>
  <PStack direction="vertical">
    <PTextarea
      v-model="insideValue"
      rows="4"
      max-length="100"
      show-word-limit
      placeholder="Word limit inside"
    />
    <PTextarea
      v-model="outsideValue"
      rows="4"
      max-length="100"
      show-word-limit
      word-limit-position="outside"
      placeholder="Word limit outside"
    />
  </PStack>
</template>
```

## Autosize

```vue demo
<script setup>
import { ref } from 'vue'

const value = ref('Type more lines and the field grows with its content.')
</script>

<template>
  <PTextarea
    v-model="value"
    autosize
    :min-rows="2"
    :max-rows="5"
    placeholder="Grow with your text..."
  />
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| rows | `string \| number` | - | Visible height in text rows |
| cols | `string \| number` | - | Visible width in characters |
| autosize | `boolean` | `false` | Grow the field's height to fit its content, bounded by `min-rows` and `max-rows` |
| min-rows | `number` | - | Minimum visible rows while `autosize` is enabled, falling back to `rows` |
| max-rows | `number` | - | Maximum visible rows while `autosize` is enabled, after which the field scrolls |
| size | `'xs' \| 'sm' \| 'md' \| 'lg'` | - | Font size, falls back to the `ConfigProvider` size |
| invalid | `boolean` | - | Show the invalid border and focus ring, also applied when the word limit is exceeded |
| readonly | `boolean` | - | Native `readonly` attribute, the value stays selectable |
| disabled | `boolean` | - | Native `disabled` attribute, blocks editing and focus |
| required | `boolean` | - | Native `required` attribute, the browser asks for a value before the form submits |
| autofocus | `boolean` | - | Focus the field as soon as it is mounted |
| min-length | `number \| string` | - | Native `minlength` attribute, validated by the browser |
| max-length | `number \| string` | - | Native `maxlength`, lifted while composing and shown by the word limit |
| trim-overflow | `boolean` | `false` | Trim overflow value after composition ends when `max-length` is set. |
| model-value | `string \| number \| null` | `` | Bound value, emitted on every keystroke |
| placeholder | `string` | - | Placeholder text shown while the value is empty |
| show-word-limit | `boolean \| string` | - | Show the character counter, `count / max` when `max-length` is set |
| word-limit-position | `'inside' \| 'outside'` | `inside` | Place the counter inside the field or below it |

## Events

| Name | Type | Description |
| --- | --- | --- |
| update:model-value | `(value: string \| number) => void` | Emitted on every keystroke that changes the text. |
| change | `(value: string \| number, details: ChangeDetails<TextareaChangeReason>) => void` | Emitted when the field is committed, as the browser fires its native `change` event. |
| focus | `(event: FocusEvent) => void` | Emitted when the textarea gains focus. |
| blur | `(event: FocusEvent) => void` | Emitted when the textarea loses focus. |
