# Project Banner

Used for temporary, project-wide notifications that require resolution

## default

```vue demo
<script setup>
import IconShield from '@tabler/icons-vue/icons/IconShield'
</script>

<template>
  <PStack direction="vertical" class="w-full">
    <PProjectBanner variant="default" label="Attack Challenge Mode is enabled for this project">
      <template #icon>
        <IconShield class="size-em" />
      </template>

      <template #action>
        <RouterLink to="/components/project-banner">Disable</RouterLink>
      </template>
    </PProjectBanner>

    <PProjectBanner variant="info" label="Attack Challenge Mode is enabled for this project">
      <template #icon>
        <IconShield class="size-em" />
      </template>

      <template #action>
        <RouterLink to="/components/project-banner">Disable</RouterLink>
      </template>
    </PProjectBanner>

    <PProjectBanner variant="error" label="Attack Challenge Mode is enabled for this project">
      <template #icon>
        <IconShield class="size-em" />
      </template>

      <template #action>
        <RouterLink to="/components/project-banner">Disable</RouterLink>
      </template>
    </PProjectBanner>

    <PProjectBanner variant="warning" label="Attack Challenge Mode is enabled for this project">
      <template #icon>
        <IconShield class="size-em" />
      </template>

      <template #action>
        <RouterLink to="/components/project-banner">Disable</RouterLink>
      </template>
    </PProjectBanner>

    <PProjectBanner variant="success" label="Attack Challenge Mode is enabled for this project">
      <template #icon>
        <IconShield class="size-em" />
      </template>

      <template #action>
        <RouterLink to="/components/project-banner">Disable</RouterLink>
      </template>
    </PProjectBanner>
  </PStack>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| label | `string \| number \| null` | - | Banner text, the default slot overrides it |
| variant | `'warning' \| 'error' \| 'success' \| 'info'` | `info` | Border, background and text colors: `warning`, `error`, `success` or `info` |

## Slots

| Name | Description |
| --- | --- |
| default | Default slot |
| icon | Icon rendered before the banner text |
| action | Action content rendered after the banner text |
