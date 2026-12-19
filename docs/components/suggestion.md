# Suggestion

Starter or follow-up prompts a user can pick. The component holds no state: `select` carries the chosen option, and the parent decides whether it fills the composer, sends the message, or hides the list.

## Default

```vue demo
<script setup>
import { shallowRef } from 'vue'

const options = [
  'Summarize this document',
  'Explain this code',
  'Plan a refactor',
]

const picked = shallowRef('')

function onSelect(option) {
  picked.value = option.value
}
</script>

<template>
  <PStack direction="vertical" gap="3">
    <PSuggestion :options="options" @select="onSelect" />
    <PText v-if="picked" variant="secondary">Selected: {{ picked }}</PText>
  </PStack>
</template>
```

## Descriptions

```vue demo
<script setup>
const options = [
  { value: 'Summarize this document', description: 'Pull out the key points' },
  { value: 'Explain this code', description: 'Walk through it line by line' },
  { value: 'Plan a refactor', description: 'Break it into safe steps' },
]

function onSelect(option) {
  console.log(option.value)
}
</script>

<template>
  <PSuggestion :options="options" @select="onSelect" />
</template>
```

## Heading

```vue demo
<script setup>
const options = [
  { value: 'Summarize this document', description: 'Pull out the key points' },
  { value: 'Explain this code', description: 'Walk through it line by line' },
  { value: 'Plan a refactor', description: 'Break it into safe steps' },
]

function onSelect(option) {
  console.log(option.value)
}
</script>

<template>
  <PSuggestion heading="Continue with" direction="vertical" :options="options" @select="onSelect" />
</template>
```

## Icons

```vue demo
<script setup>
import IconCode from '@tabler/icons-vue/icons/IconCode'
import IconFileText from '@tabler/icons-vue/icons/IconFileText'
import IconListCheck from '@tabler/icons-vue/icons/IconListCheck'

const options = [
  { value: 'Summarize this document', icon: IconFileText },
  { value: 'Explain this code', icon: IconCode },
  { value: 'Plan a refactor', icon: IconListCheck },
]

function onSelect(option) {
  console.log(option.value)
}
</script>

<template>
  <PSuggestion :options="options" @select="onSelect" />
</template>
```

## Disabled

```vue demo
<script setup>
const options = [
  { value: 'Summarize this document', description: 'Pull out the key points' },
  { value: 'Explain this code', description: 'Walk through it line by line', disabled: true },
]

function onSelect(option) {
  console.log(option.value)
}
</script>

<template>
  <PStack direction="vertical" gap="3">
    <PSuggestion :options="options" @select="onSelect" />
    <PSuggestion :options="['Summarize this document', 'Explain this code']" disabled />
  </PStack>
</template>
```

## Sizes

```vue demo
<script setup>
const options = ['Summarize this document', 'Explain this code']
</script>

<template>
  <PStack direction="vertical" gap="3">
    <PSuggestion :options="options" size="sm" />
    <PSuggestion :options="options" />
    <PSuggestion :options="options" size="lg" />
  </PStack>
</template>
```

## Empty conversation

```vue demo
<script setup>
import IconSparkles from '@tabler/icons-vue/icons/IconSparkles'

const options = [
  { value: 'Summarize this document', description: 'Pull out the key points' },
  { value: 'Explain this code', description: 'Walk through it line by line' },
  { value: 'Plan a refactor', description: 'Break it into safe steps' },
]

function onSelect(option) {
  console.log(option.value)
}
</script>

<template>
  <PWelcome heading="What can I help with?" description="Pick a starter or ask your own question.">
    <template #icon>
      <IconSparkles class="size-10 text-foreground-secondary" aria-hidden="true" />
    </template>

    <PStack justify="center">
      <PSuggestion :options="options" @select="onSelect" />
    </PStack>
  </PWelcome>
</template>
```

## Fill a composer

Handle `select` to put the prompt in a composer; call your send function instead when a click should send right away.

```vue demo
<script setup>
import { ref } from 'vue'

const draft = ref('')
const options = ['Summarize this document', 'Explain this code', 'Plan a refactor']

function fill(option) {
  draft.value = option.value
}
</script>

<template>
  <PStack direction="vertical" gap="3">
    <PTextarea v-model="draft" :rows="2" placeholder="Ask anything..." />
    <PSuggestion :options="options" @select="fill" />
  </PStack>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| options | `SuggestionOptions` | - | Prompts to offer; a string is shorthand for `{ value, label }` |
| heading | `ComponentText` | - | Visible heading above the list, replaceable through the `heading` slot |
| direction | `'horizontal' \| 'vertical'` | `'horizontal'` | Lay the items out in a row that wraps, or in a column |
| size | `'sm' \| 'md' \| 'lg'` | - | Text and padding size, falls back to the config provider size |
| disabled | `boolean` | - | Disable every item |

### SuggestionOption

| Name | Type | Description |
| --- | --- | --- |
| value | `string \| number` | Value emitted when the suggestion is chosen; the identity of the item |
| label | `ComponentText` | Text shown on screen, falls back to `value` |
| description | `ComponentText` | Second line below the label |
| icon | `string \| Component` | Icon rendered before the label |
| disabled | `boolean` | Ignore clicks on this item only; it stays focusable so assistive technology can announce it, the group `disabled` also applies |
| confirm | `string` | What choosing it does, in the words a person reads; an agent asks before it presses this option |

## Events

| Name | Type | Description |
| --- | --- | --- |
| select | `(option: SuggestionOption) => void` | Emitted when the user chooses a suggestion. |

## Slots

| Name | Description |
| --- | --- |
| heading | Replaces the `heading` text |
| item | Replaces one item's content. Slot props: `item`, `index`. |
