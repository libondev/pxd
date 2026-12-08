# Marquee

Scrolling text notification bar for displaying long messages.

## Default

Use `text` prop or default slot to set the content.

```vue demo
<template>
  <PStack direction="vertical">
    <PMarquee text="The quick brown fox jumps over the lazy dog. This is a long text that will scroll automatically when it overflows the container." />

    <PMarquee>
      <span>The quick brown fox jumps over the lazy dog. This is a long text that will scroll automatically when it overflows the container. This content is provided via the default slot.</span>
    </PMarquee>
  </PStack>
</template>
```

## Custom Colors

Use `color` and `background` to customize the appearance.

```vue demo
<template>
  <PStack direction="vertical">
    <PMarquee text="Default style with orange text on yellow background." />

    <PMarquee
      text="Blue text on light blue background."
      color="var(--color-blue-900)"
      background="var(--color-blue-100)"
    />

    <PMarquee
      text="Red text on light red background."
      color="var(--color-red-900)"
      background="var(--color-red-100)"
    />
  </PStack>
</template>
```

## Prefix

Use the `prefix` slot to add a custom icon on the left.

```vue demo
<script setup>
import IconInfoCircleFilled from '@tabler/icons-vue/icons/IconInfoCircleFilled'
import IconVolume from '@tabler/icons-vue/icons/IconVolume'
</script>

<template>
  <PStack direction="vertical">
    <PMarquee text="Notice with an information icon on the left side.">
      <template #prefix>
        <IconInfoCircleFilled class="size-em" />
      </template>
    </PMarquee>

    <PMarquee text="Notice with a volume icon on the left side.">
      <template #prefix>
        <IconVolume class="size-em" />
      </template>
    </PMarquee>
  </PStack>
</template>
```

## Suffix

Use the `suffix` slot to add actions on the right.

```vue demo
<script setup>
import IconX from '@tabler/icons-vue/icons/IconX'
</script>

<template>
  <PStack direction="vertical">
    <PMarquee text="This notice has a close button on the right side. Click the X to dismiss.">
      <template #prefix>
        <span class="text-xs">📢</span>
      </template>

      <template #suffix>
        <PButton icon-only size="xs" variant="ghost">
          <IconX class="size-em" />
        </PButton>
      </template>
    </PMarquee>
  </PStack>
</template>
```

## Speed and Delay

Control the scrolling speed with `speed` (px/s) and the initial delay with `delay` (milliseconds).

```vue demo
<template>
  <PStack direction="vertical">
    <PMarquee
      text="Slow scrolling speed at 30px/s with 2 seconds delay."
      :speed="30"
      :delay="2000"
    />

    <PMarquee
      text="Default speed at 60px/s with 1 second delay."
    />

    <PMarquee
      text="Fast scrolling speed at 120px/s with no delay."
      :speed="120"
      :delay="0"
    />
  </PStack>
</template>
```

## Pause on Hover

Hovering the marquee pauses the scrolling animation. Set `pauseOnHover` to `false` to keep scrolling while hovered.

```vue demo
<template>
  <PStack direction="vertical">
    <PMarquee text="Hover me to pause the scrolling animation, move away to resume." />

    <PMarquee
      text="This one keeps scrolling even when you hover over it."
      :pause-on-hover="false"
    />
  </PStack>
</template>
```

## Disable Scrolling

Set `scrollable` to `false` to disable the scrolling animation.

```vue demo
<template>
  <PStack direction="vertical">
    <PMarquee
      text="Short text that fits."
      :scrollable="false"
    />

    <PMarquee
      text="This is a long text that will not scroll because scrollable is set to false. The text will be truncated with ellipsis."
      :scrollable="false"
    />
  </PStack>
</template>
```

## Wrapable

Set `wrapable` to `true` to wrap the text to the next line.

```vue demo
<template>
  <PMarquee
    text="This is a long text that will not scroll because scrollable is set to false. The text will be truncated with ellipsis."
    :scrollable="false"
    wrapable
  />
</template>
```

## Replay

Use `ref` to access the `reset()` method, which restarts the scrolling animation and emits the `replay` event.

```vue demo
<script setup>
import { shallowRef } from 'vue'

const marqueeRef = shallowRef()
</script>

<template>
  <PStack direction="vertical">
    <PMarquee
      ref="marqueeRef"
      text="Click the button below to reset and replay this scrolling animation."
    />

    <PButton size="sm" @click="marqueeRef?.reset()">Reset Animation</PButton>
  </PStack>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| as | `string \| object` | `div` | Element or component rendered as the root |
| text | `string` | `` | Text to scroll, used when the default slot is empty |
| color | `string` | `var(--color-amber-900)` | Any CSS color applied to the text |
| background | `string` | `var(--color-amber-100)` | Any CSS color applied to the background |
| delay | `number` | `1000` | Milliseconds to wait before the first scroll starts |
| speed | `number` | `60` | Scrolling speed in pixels per second |
| scrollable | `boolean` | `true` | Animate the content; `false` truncates it with an ellipsis |
| wrapable | `boolean` | `false` | Let the text wrap onto multiple lines, requires `scrollable` to be `false` |
| pause-on-hover | `boolean` | `true` | Pause the animation while the pointer is over the marquee |

## Events

| Name | Type | Description |
| --- | --- | --- |
| click | `(event: MouseEvent) => void` | Emitted when the marquee root is clicked. |
| replay | `() => void` | Emitted on every completed scroll pass, both the first run and each loop iteration. |

## Slots

| Name | Description |
| --- | --- |
| default | Default slot |
| prefix | Content rendered before the scrolling text |
| suffix | Content rendered after the scrolling text |

## Methods

| Name | Type | Description |
| --- | --- | --- |
| reset | `() => void` | Re-measure the wrapper and the content, then restart the scroll animation. |
