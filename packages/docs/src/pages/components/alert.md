# Alert

Display text that requires attention or provides additional information.

## Default

```vue demo
<template>
  <PStack gap="2">
    <PAlert size="sm"> A small alert. </PAlert>

    <PAlert> A default alert. </PAlert>

    <PAlert size="lg"> A large alert. </PAlert>
  </PStack>
</template>
```

## Action

```vue demo
<template>
  <PStack gap="2">
    <PAlert>
      This alert details some information.

      <template #action>
        <PButton variant="primary" size="sm"> Upgrade </PButton>
      </template>
    </PAlert>

    <PAlert>
      This alert details a large amount information that could potentially wrap into two or more
      lines, forcing the height of the Alert to be larger.

      <template #action>
        <PButton variant="primary" size="sm"> Upgrade </PButton>
      </template>
    </PAlert>
  </PStack>
</template>
```

## Variants

```vue demo
<template>
  <PStack direction="vertical" gap="3">
    <PAlert variant="default"> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="primary"> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="success"> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="error"> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="warning"> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="violet"> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="cyan"> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="ghost"> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="default" fill> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="primary" fill> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="success" fill> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="error" fill> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="warning" fill> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="violet" fill> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <PAlert variant="cyan" fill> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>
  </PStack>
</template>
```

## Label

```vue demo
<template>
  <PStack direction="vertical">
    <b class="text-sm font-medium">Custom Label</b>

    <!-- prop label -->
    <PAlert label="Alert"> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>

    <!-- slot label -->
    <PAlert>
      <template #label>
        <b class="text-sm font-medium">Custom Label</b>
      </template>

      Lorem ipsum dolor sit amet consectetur adipisicing elit.
    </PAlert>

    <b class="text-sm font-medium">No Label</b>
    <PAlert :show-label="false"> Lorem ipsum dolor sit amet consectetur adipisicing elit. </PAlert>
  </PStack>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| variant | `'success' \| 'error' \| 'warning' \| 'default' \| 'primary' \| 'violet' \| 'cyan'` | `default` | `ghost` | Color and icon variant: `default`, `primary`, `success`, `error`, `warning`, `violet`, `cyan` |
| size | `'sm' \| 'md' \| 'lg'` | - | Padding and text size, falls back to the `ConfigProvider` size |
| text | `string` | - | Content |
| fill | `boolean` | - | Fill the background instead of only drawing a border |
| label | `string \| number \| null` | - | Custom label text; the variant icon renders when omitted |
| show-label | `boolean` | `true` | Show the label area; `false` hides both the icon and text |

## Slots

| Name | Description |
| --- | --- |
| default | Default slot |
| label | Replaces the label area, including the default variant icon |
| action | Action content rendered at the trailing edge |
