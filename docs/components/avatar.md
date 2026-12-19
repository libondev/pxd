# Avatar

Avatars represent a user or a team

## Default

```vue demo
<template>
  <PStack>
    <PAvatar src="https://avatars.githubusercontent.com/u/6880091?v=4" />
    <PAvatar src="https://avatars.githubusercontent.com/u/9113740?v=4" />
    <PAvatar src="https://avatars.githubusercontent.com/u/13041?v=4" />
  </PStack>
</template>
```

## Group

```vue demo
<script setup>
const data = [
  { src: 'https://avatars.githubusercontent.com/u/6880091?v=4' },
  { src: 'https://avatars.githubusercontent.com/u/9113740?v=4' },
  { src: 'https://avatars.githubusercontent.com/u/13041?v=4' },
  { src: 'https://avatars.githubusercontent.com/u/169298?v=4' },
  { src: 'https://avatars.githubusercontent.com/u/3676859?v=4' },
]
</script>

<template>
  <PAvatarGroup :data="data" :max-count="3" dimension="28" />
</template>
```

## Badge

```vue demo
<script setup>
import IconBrandGithub from '@tabler/icons-vue/icons/IconBrandGithub'
</script>

<template>
  <PAvatar src="https://avatars.githubusercontent.com/u/6880091?v=4">
    <template #icon>
      <IconBrandGithub class="size-em" />
    </template>
  </PAvatar>
</template>
```

## With custom icon

```vue demo
<script setup>
import IconCircleArrowDown from '@tabler/icons-vue/icons/IconCircleArrowDown'
import IconCircleCheckFilled from '@tabler/icons-vue/icons/IconCircleCheckFilled'
import IconClock from '@tabler/icons-vue/icons/IconClock'
</script>

<template>
  <PStack direction="vertical">
    <PAvatar show-placeholder>
      <template #icon>
        <IconCircleArrowDown class="size-em text-gray-900" />
      </template>
    </PAvatar>
    <PAvatar show-placeholder>
      <template #icon>
        <IconCircleCheckFilled class="size-em text-gray-900" />
      </template>
    </PAvatar>
    <PAvatar show-placeholder>
      <template #icon>
        <IconClock class="size-em text-gray-900" />
      </template>
    </PAvatar>
  </PStack>
</template>
```

## Text Avatar

```vue demo
<template>
  <PAvatar alt="LT" />
</template>
```

## Loading

```vue demo
<template>
  <PAvatar src="https://avatars.githubusercontent.com/u/3676859?v=4" loading />
</template>
```

## Placeholder

```vue demo
<template>
  <PAvatar show-placeholder />
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| src | `string` | - | URL of the image to display |
| alt | `string` | - | Image alt text, also used as the initials fallback |
| dimension | `number \| string` | - | Diameter in `px`, inherits the group dimension when nested |
| loading | `boolean` | - | Show a spinning ring over the avatar |
| show-placeholder | `boolean` | - | Render the shimmering placeholder instead of the image |

## Events

| Name | Type | Description |
| --- | --- | --- |
| load | `(event: Event) => void` | Emitted when the avatar image has finished loading. |
| error | `(event: Event) => void` | Emitted when the avatar image fails to load or its request is aborted. |
| loadstart | `(event: Event) => void` | Emitted when the avatar image starts loading. |

## AvatarGroup Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| max-count | `number` | `5` | Avatars shown before the `+N` counter appears |
| dimension | `number \| string` | - | Diameter in `px` applied to every avatar in the group |
| data | `AvatarGroupItem[]` | `() => []` | Avatars to render, each with `src`, `alt` and `loading` |

## Slots

| Name | Description |
| --- | --- |
| default | Default slot |
| icon | Badge content rendered over the avatar |

## Methods

| Name | Type | Description |
| --- | --- | --- |
| getLoadingStatus | `() => AvatarStatus` | Return the current image loading status. |
