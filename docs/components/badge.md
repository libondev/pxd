# Badge

An indicator of a numeric value or a state.

## Default

```vue demo
<script setup>
import IconInbox from '@tabler/icons-vue/icons/IconInbox'
</script>

<template>
  <PStack>
    <PBadge variant="primary">
      <PButton icon-only></PButton>
    </PBadge>
    <PBadge variant="success">
      <PButton icon-only></PButton>
    </PBadge>
    <PBadge variant="warning">
      <PButton icon-only></PButton>
    </PBadge>
    <PBadge variant="error">
      <PButton icon-only></PButton>
    </PBadge>
    <PBadge variant="secondary">
      <PButton icon-only></PButton>
    </PBadge>
  </PStack>
</template>
```

## Size

```vue demo
<template>
  <PBadge dimension="15">
    <PButton icon-only />
  </PBadge>
</template>
```

## Text

```vue demo
<script setup>
import IconInbox from '@tabler/icons-vue/icons/IconInbox'
</script>

<template>
  <PBadge label="99+" variant="error">
    <PButton icon-only>
      <IconInbox class="size-em" />
    </PButton>
  </PBadge>
</template>
```

## Inset

Use the inset prop to display the Badge inside the component. This is useful when dealing with rounded components.

```vue demo
<template>
  <PBadge variant="success" inset>
    <PAvatar src="https://avatars.githubusercontent.com/u/47918504?v=4" />
  </PBadge>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| dimension | `number \| string` | - | Diameter of the dot shown when no `label` is set |
| inset | `boolean` | - | Display the badge inside the wrapped component |
| label | `string \| number \| null` | - | Text rendered inside the badge, such as `99+` |
| variant | `'primary' \| 'error' \| 'warning' \| 'success' \| 'secondary'` | `primary` | Badge color |

## Slots

| Name | Description |
| --- | --- |
| default | Default slot |
