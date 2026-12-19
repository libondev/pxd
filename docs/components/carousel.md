# Carousel

Loop a series of images or texts in a limited space.

## Default

Slides are declared with the `options` prop; the `item` slot provides their content. Without it each slide renders its `label`. The active indicator expands into a pill and fills up as the autoplay timer advances; hovering pauses it.

```vue demo
<script setup>
import { ref } from 'vue'

const slides = [
  { value: 1, label: 'Slide 1' },
  { value: 2, label: 'Slide 2' },
  { value: 3, label: 'Slide 3' },
  { value: 4, label: 'Slide 4' },
]

const direction = ref('horizontal')
const indicatorPosition = ref('center')
</script>

<template>
  <PStack direction="vertical">
    <PSegmented v-model="direction">
      <PSegmentedItem label="horizontal" value="horizontal" />
      <PSegmentedItem label="vertical" value="vertical" />
    </PSegmented>

    <PSegmented v-model="indicatorPosition">
      <PSegmentedItem label="center" value="center" />
      <PSegmentedItem label="top" value="top" />
      <PSegmentedItem label="bottom" value="bottom" />
      <PSegmentedItem label="left" value="left" />
      <PSegmentedItem label="right" value="right" />
    </PSegmented>

    <PCarousel
      :options="slides"
      :direction="direction"
      :indicator-position="indicatorPosition"
    >
      <template #item="{ item }">
        <div class="flex items-center justify-center h-full bg-gray-200 nth-[2n]:bg-gray-300">
          {{ item.label }}
        </div>
      </template>
    </PCarousel>
  </PStack>
</template>
```

## Custom indicator

The `indicator` slot replaces the built-in indicators.

```vue demo
<script setup>
const slides = [{ value: 1, label: 'Slide 1' }, { value: 2, label: 'Slide 2' }, { value: 3, label: 'Slide 3' }, { value: 4, label: 'Slide 4' }]
</script>

<template>
  <PCarousel :options="slides">
    <template #item="{ item }">
      <div class="flex items-center justify-center h-full bg-gray-200 nth-[2n]:bg-gray-300">
        {{ item.label }}
      </div>
    </template>

    <template #indicator="{ total, current }">
      <span class="flex items-center text-xs font-mono py-0.5 px-1.5 rounded-full bg-gray-100">
        {{ current + 1 }}/{{ total }}
      </span>
    </template>
  </PCarousel>
</template>
```

## Wheel toggle

Use the mouse wheel to switch (if `loop=true` is set, it may cause the cursor to be placed on the carousel and the page cannot be scrolled).

```vue demo
<script setup>
const slides = [{ value: 1, label: 'Slide 1' }, { value: 2, label: 'Slide 2' }, { value: 3, label: 'Slide 3' }, { value: 4, label: 'Slide 4' }]
</script>

<template>
  <PCarousel toggle-on-wheel :options="slides">
    <template #item="{ item }">
      <div class="flex items-center justify-center h-full bg-gray-200 nth-[2n]:bg-gray-300">
        {{ item.label }}
      </div>
    </template>
  </PCarousel>
</template>
```

## Disable indicator and arrows

```vue demo
<script setup>
const slides = [{ value: 1, label: 'Slide 1' }, { value: 2, label: 'Slide 2' }, { value: 3, label: 'Slide 3' }, { value: 4, label: 'Slide 4' }]
</script>

<template>
  <PCarousel :show-indicator="false" :show-arrow="false" :options="slides">
    <template #item="{ item }">
      <div class="flex items-center justify-center h-full bg-gray-200 nth-[2n]:bg-gray-300">
        {{ item.label }}
      </div>
    </template>
  </PCarousel>
</template>
```

## Disable autoplay and loop

```vue demo
<script setup>
const slides = [{ value: 1, label: 'Slide 1' }, { value: 2, label: 'Slide 2' }, { value: 3, label: 'Slide 3' }, { value: 4, label: 'Slide 4' }]
</script>

<template>
  <PCarousel :autoplay="false" :loop="false" :options="slides">
    <template #item="{ item }">
      <div class="flex items-center justify-center h-full bg-gray-200 nth-[2n]:bg-gray-300">
        {{ item.label }}
      </div>
    </template>
  </PCarousel>
</template>
```

## Disable pause on hover

By default, it will pause when the mouse is over the carousel.

```vue demo
<script setup>
const slides = [{ value: 1, label: 'Slide 1' }, { value: 2, label: 'Slide 2' }, { value: 3, label: 'Slide 3' }, { value: 4, label: 'Slide 4' }]
</script>

<template>
  <PCarousel :pause-on-hover="false" :options="slides">
    <template #item="{ item }">
      <div class="flex items-center justify-center h-full bg-gray-200 nth-[2n]:bg-gray-300">
        {{ item.label }}
      </div>
    </template>
  </PCarousel>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| options | `CarouselOption[]` | `[]` | Slides to loop over; `label` is rendered when no `item` slot is given |
| index | `number` | `0` | Index of the initially displayed item |
| loop | `boolean` | `true` | Wrap around when reaching either end |
| show-arrow | `boolean` | `true` | Show the previous and next arrows |
| height | `number \| string` | `180` | Height of the viewport; numbers are treated as `px` |
| autoplay | `boolean` | `true` | Advance to the next item automatically |
| interval | `number` | `3000` | Delay between autoplay transitions, in milliseconds |
| show-indicator | `boolean` | `true` | Show the page indicators; the active one grows and fills as the autoplay timer runs |
| direction | `'horizontal' \| 'vertical'` | `horizontal` | Axis along which the items slide and swipe |
| indicator-position | `BasePosition \| 'center'` | `center` | Placement of the indicator relative to the viewport |
| pause-on-hover | `boolean` | `true` | Suspend autoplay while the pointer is over the carousel |
| toggle-on-wheel | `boolean` | - | Switch items on mouse wheel instead of scrolling the page |

## Events

| Name | Type | Description |
| --- | --- | --- |
| change | `(index: number, details: ChangeDetails<CarouselChangeReason>) => void` | Emitted after the carousel has moved to another slide. |

## Slots

| Name | Description |
| --- | --- |
| item | Content of one slide, receives `{ item, index }` |
| indicator | Indicator content, receives `{ current, total }` |
