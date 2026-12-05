# Dropdown

Dropdown menu opened via button. Supports typeahead and keyboard navigation.

## Default

The component inherits from popover and supports all the properties of popover. For details, See: [Popover](/components/popover).

```vue demo
<script setup>
const options = [
  { label: 'One', value: 'one' },
  { label: 'Two', value: 'two' },
  { label: 'Three', value: 'three', disabled: true },
  { label: 'Remove', value: 'remove', variant: 'warning' },
  { label: 'Delete', value: 'delete', variant: 'error' },
]

function onChange(item) {
  console.log(item)
}
</script>

<template>
  <PStack>
    <PDropdown :options="options" @change="onChange">
      <PButton variant="primary">Actions</PButton>
    </PDropdown>

    <!-- Custom rendering dropdown-items -->
    <PDropdown :options="options" @change="onChange">
      <PButton variant="primary">Actions</PButton>

      <template #item="{ item }">
        {{ item.label }} - {{ item.value }}
      </template>
    </PDropdown>
  </PStack>
</template>
```

## Link items

```vue demo
<script setup>
const options = [
  { as: 'RouterLink', to: 'dropdown', label: 'One', value: 'one' },
  { as: 'RouterLink', to: 'dropdown', label: 'Two', value: 'two' },
  { as: 'RouterLink', to: 'dropdown', label: 'Three', value: 'three', disabled: true },
  { as: 'RouterLink', to: 'dropdown', label: 'Four', value: 'four', variant: 'warning' },
  { as: 'RouterLink', to: 'dropdown', label: 'Delete', value: 'delete', variant: 'error' },
]
</script>

<template>
  <PStack>
    <PDropdown :options="options">
      <PButton variant="primary">Actions</PButton>
    </PDropdown>

    <!-- Custom rendering dropdown-items -->
    <PDropdown :options="options">
      <PButton variant="primary">Actions</PButton>

      <template #item="{ item }">
        {{ item.label }}
      </template>
    </PDropdown>
  </PStack>
</template>
```

## Without closeOnPressEscape

Pressing esc after setting will not close.

```vue demo
<script setup>
const options = [
  { label: 'One', value: 'one' },
  { label: 'Two', value: 'two' },
  { label: 'Three', value: 'three', disabled: true },
  { label: 'Delete', value: 'delete', variant: 'error' },
]
</script>

<template>
  <PDropdown :options="options" :close-on-press-escape="false">
    <PButton variant="primary">Actions</PButton>
  </PDropdown>
</template>
```

## Dropdown position

```vue demo
<script setup>
const options = [
  { label: 'One', value: 'one' },
  { label: 'Two', value: 'two' },
  { label: 'Three', value: 'three', disabled: true },
  { label: 'Delete', value: 'delete', variant: 'error' },
]
</script>

<template>
  <PDropdown :options="options" position="right-start">
    <PButton variant="primary">Actions</PButton>
  </PDropdown>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| options | `ListOption[]` | `() => []` | Items to render, each may be a single option or a group |
| disabled | `boolean` | - | Disable the trigger so the dropdown cannot be opened |
| position | `'top' \| 'right' \| 'bottom' \| 'left' \| ...` | `bottom-start` | Placement of the dropdown relative to the trigger |
| model-value | `ListOptionSelected['value'] \| ListOptionSelected['value'][]` | - | Selected value, an array when `multiple` is set |
| multiple | `boolean` | - | Keep the dropdown open and let several options be selected |
| virtual | `boolean` | `false` | Enable virtualized rendering for large option sets |

## Events

| Name | Type | Description |
| --- | --- | --- |
| change | `(value: ListModelValue, details: ChangeDetails<DropdownChangeReason>) => void` | Emitted once the option selection is committed, right away for a single-select dropdown and on close for a multiple one. |
| update:model-value | `(value: ListModelValue) => void` | Emitted on every option toggle, while the dropdown stays open in a multiple dropdown. |

## Slots

| Name | Description |
| --- | --- |
| default | Default slot |
| item | Custom item content: `{ item, index }` |
| footer | Bottom area of the dropdown, below the option list. |
