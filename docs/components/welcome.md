# Welcome

Opening screen for an empty AI conversation. It centers an icon, heading and description, then leaves room below for starter prompts and actions.

## Default

```vue demo
<script setup>
import IconSparkles from '@tabler/icons-vue/icons/IconSparkles'
</script>

<template>
  <PWelcome
    heading="What can I help with?"
    description="Ask a question, paste code, or start from one of the suggestions."
  >
    <template #icon>
      <IconSparkles class="size-10 text-foreground-secondary" aria-hidden="true" />
    </template>

    <PStack direction="horizontal" gap="2" wrap justify="center">
      <PButton size="sm" variant="ghost">Summarize a document</PButton>
      <PButton size="sm" variant="ghost">Explain this code</PButton>
      <PButton size="sm" variant="ghost">Plan a refactor</PButton>
    </PStack>
  </PWelcome>
</template>
```

## Custom Content

Every text prop can be replaced by its slot, and the default slot holds any starter prompts or primary action.

```vue demo
<template>
  <PWelcome>
    <template #heading>
      Welcome back, <strong>Ada</strong>
    </template>

    <template #description>
      Pick up where you left off, or start a new thread.
    </template>

    <PButton>New chat</PButton>
  </PWelcome>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| heading | `string` | - | Heading text, overridable by the `heading` slot |
| description | `string` | - | Supporting text, overridable by the `description` slot |

## Slots

| Name | Description |
| --- | --- |
| default | Content below the description, such as starter prompts or actions |
| icon | Icon or logo shown above the heading |
| heading | Replaces the `heading` text |
| description | Replaces the `description` text |
