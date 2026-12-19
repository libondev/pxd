# ScrollLoop

Continuously scroll content in an infinite, seamless loop along the vertical or horizontal axis.

## Default

Pass `data` to render the items. The list is repeated as many times as needed to cover the viewport, then scrolls one full copy for a seamless loop.

```vue demo
<template>
  <PScrollLoop class="h-[160px]" :data="['Create', 'Explore', 'Build', 'Ship']" />
</template>
```

## Item Slot

Use the `item` slot to render each entry from `data` yourself.

```vue demo
<template>
  <PScrollLoop class="h-[160px]" :data="['Create', 'Explore', 'Build', 'Ship']">
    <template #item="{ item, index }">
      <PText size="lg">{{ index }} · {{ item }}</PText>
    </template>
  </PScrollLoop>
</template>
```

## Horizontal

Set `direction` to `horizontal` to scroll from right to left.

```vue demo
<template>
  <PScrollLoop direction="horizontal" :data="['Create', 'Explore', 'Build', 'Ship']">
    <template #item="{ item }">
      <PText class="px-2">{{ item }}</PText>
    </template>
  </PScrollLoop>
</template>
```

## Reverse

Set `reverse` to scroll in the opposite direction.

```vue demo
<template>
  <PScrollLoop class="h-[160px]" reverse :data="['Create', 'Explore', 'Build', 'Ship']" />
</template>
```

## Speed

Control the scrolling speed in pixels per second with `speed`.

```vue demo
<template>
  <PScrollLoop direction="horizontal" :speed="120" :data="['Create', 'Explore', 'Build', 'Ship']">
    <template #item="{ item }">
      <PText class="px-2">{{ item }}</PText>
    </template>
  </PScrollLoop>
</template>
```

## Pause on Hover

Set `pauseOnHover` to pause the animation while the pointer is over the loop.

```vue demo
<template>
  <PScrollLoop direction="horizontal" pause-on-hover :data="['Create', 'Explore', 'Build', 'Ship']">
    <template #item="{ item }">
      <PText class="px-2">{{ item }}</PText>
    </template>
  </PScrollLoop>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| as | `string \| object` | `div` | Element or component rendered as the root |
| data | `ScrollLoopData` | `[]` | Items to scroll; each entry is rendered through the `item` slot or its label |
| direction | `'horizontal' \| 'vertical'` | `vertical` | Axis the content scrolls along |
| reverse | `boolean` | `false` | Scroll in the opposite direction |
| speed | `number` | `40` | Scrolling speed in pixels per second |
| pause-on-hover | `boolean` | `false` | Pause the animation while the pointer is over the loop |
| content-class | `string \| any[] \| Record<string, any>` | | Class applied to each repeated content group |

## Slots

| Name | Description |
| --- | --- |
| item | Render one entry from `data`; receives `item` and `index` |
