# Tooltip

Display prompt information for mouse hover.

## Default

The component inherits from popover and supports all the properties of popover. For details, See: [Popover](/components/popover).

```vue demo
<template>
  <PStack>
    <PTooltip position="left" content="The Evil Rabbit Jumped over the Fence">
      <PButton>Hover me</PButton>
    </PTooltip>

    <PTooltip position="top" trigger="click" content="The Evil Rabbit Jumped over the Fence">
      <PButton>Click me</PButton>
    </PTooltip>

    <PTooltip
      position="right"
      trigger="contextmenu"
      content="The Evil Rabbit Jumped over the Fence"
    >
      <PButton>Rightclick me</PButton>
    </PTooltip>
  </PStack>
</template>
```

## Variant

```vue demo
<template>
  <PStack>
    <PTooltip variant="inverted" content="The Evil Rabbit Jumped over the Fence">
      <PButton>inverted</PButton>
    </PTooltip>

    <PTooltip variant="default" content="The Evil Rabbit Jumped over the Fence">
      <PButton>default</PButton>
    </PTooltip>

    <PTooltip variant="success" content="The Evil Rabbit Jumped over the Fence">
      <PButton>success</PButton>
    </PTooltip>

    <PTooltip variant="warning" content="The Evil Rabbit Jumped over the Fence">
      <PButton>warning</PButton>
    </PTooltip>

    <PTooltip variant="error" content="The Evil Rabbit Jumped over the Fence">
      <PButton>error</PButton>
    </PTooltip>

    <PTooltip variant="violet" content="The Evil Rabbit Jumped over the Fence">
      <PButton>violet</PButton>
    </PTooltip>
  </PStack>
</template>
```

## Interactive

Tooltip content is non-interactive by default. Set `interactive=true` to keep the popup open while the pointer moves over it.

```vue demo
<script setup>
const content = 'Do not go gentle into that good night, rage, rage against the dying of the light.'
</script>

<template>
  <PTooltip variant="success" interactive>
    <PButton> Hover me </PButton>

    <template #content>
      {{ content }}
    </template>
  </PTooltip>
</template>
```

## Delay

```vue demo
<template>
  <PStack>
    <PTooltip :show-delay="0" :hide-delay="0" content="The Evil Rabbit Jumped over the Fence">
      <PButton>0ms</PButton>
    </PTooltip>

    <PTooltip content="The Evil Rabbit Jumped over the Fence">
      <PButton>Show/Hide: 300ms(default)</PButton>
    </PTooltip>

    <PTooltip :show-delay="200" :hide-delay="400" content="The Evil Rabbit Jumped over the Fence">
      <PButton>Show: 200ms, Hide: 400ms</PButton>
    </PTooltip>
  </PStack>
</template>
```

## No arrow

```vue demo
<script setup>
const content = 'Do not go gentle into that good night, rage, rage against the dying of the light.'
</script>

<template>
  <PTooltip :content="content" :show-arrow="false">
    <PButton> Hover to active </PButton>
  </PTooltip>
</template>
```

## Custom content

```vue demo
<template>
  <PTooltip>
    <PButton>Hover me</PButton>

    <template #content> The <b>Evil Rabbit</b> Jumped over the <i>Fence</i>. </template>
  </PTooltip>
</template>
```

## Components

```vue demo
<template>
  <PStack align="center" gap="8">
    <PTooltip content="The Evil Rabbit Jumped over the Fence">
      <PCheckbox label="Checkbox" />
    </PTooltip>

    <PTooltip content="The Evil Rabbit Jumped over the Fence">
      <PTag>LEFT</PTag>
    </PTooltip>

    <PTooltip content="The Evil Rabbit Jumped over the Fence">
      <PSpinner />
    </PTooltip>
  </PStack>
</template>
```

## DesktopOnly

```vue demo
<template>
  <PTooltip content="The Evil Rabbit Jumped over the Fence" desktop-only>
    <PButton>Only show on desktop</PButton>
  </PTooltip>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| content | `string` | - | Plain text content, overridable by the `content` slot |
| variant | `'default' \| 'error' \| 'warning' \| 'success' \| 'inverted' \| 'violet'` | `default` | Color scheme: `default`, `inverted`, `success`, `warning`, `error` or `violet` |
| position | `'top' \| 'right' \| 'bottom' \| 'left' \| ...` | `top` | Preferred placement, flipped when there is no room; `-start` and `-end` align to the edge |
| disabled | `boolean` | - | Prevent the tooltip from opening on any trigger |
| show-delay | `number` | `300` | Delay in `ms` before the tooltip appears |
| hide-delay | `number` | `300` | Delay in `ms` before the tooltip disappears |
| desktop-only | `boolean` | - | Never open the tooltip on touch devices |
| content-class | `string \| any[] \| object` | - | Extra class merged into the tooltip content element |

## Slots

| Name | Description |
| --- | --- |
| default | Default slot |
| content | Content slot |
