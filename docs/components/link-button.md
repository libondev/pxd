# Link Button

Links built on the [Button](/components/button) styles.

## Default

LinkButton reuses the [Button](/components/button) styling on its own root element.

```vue demo
<template>
  <PStack>
    <PLinkButton href="javascript:;">button</PLinkButton>
    <PLinkButton href="javascript:;"> slot button </PLinkButton>
  </PStack>
</template>
```

## Text Link

Set `variant="link"` to convert it into a link in normal text form.

```vue demo
<template>
  <PStack>
    <PLinkButton href="javascript:;" variant="link">link button</PLinkButton>
  </PStack>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| href | `string` | - | Paths starting with `/` or `#` render as `router-link` when the host registers one, otherwise as `a`; an empty value renders a plain `button` |
| target | `'_blank' \| '_self' \| '_parent' \| '_top'` | `_self` | Browsing context of the link, e.g. `_blank` opens a new tab |
| external-icon | `boolean` | - | Show an external link icon in the suffix |
| align | `'left' \| 'center' \| 'right'` | `left` | Horizontal alignment of the button content |
| variant | `'default' \| 'primary' \| 'error' \| 'error-subtle' \| 'warning' \| 'warning-subtle' \| 'success' \| 'success-subtle' \| 'ghost' \| 'simple' \| 'link'` | - | Colour scheme, one of `primary`, `error`, `error-subtle`, `warning`, `warning-subtle`, `success`, `success-subtle`, `ghost`, `simple` or `link` |
| size | `'xs' \| 'sm' \| 'md' \| 'lg'` | - | Size preset controlling height, padding and font size |
| shape | `'default' \| 'square' \| 'rounded'` | `default` | Corner radius, `square` removes it and `rounded` makes it fully round |
| icon-only | `boolean` | `false` | Render as a square icon-only button with centered content |
| text | `string` | - | Text rendered when the default slot is empty |
| loading | `boolean` | - | Cover the button with a loading overlay and treat the link as disabled |
| disabled | `boolean` | - | Disable the link, also implied by `loading` or a disabled group |
| full-width | `boolean` | - | Stretch the link to fill the whole line |

## Events

| Name | Type | Description |
| --- | --- | --- |
| click | `(event: MouseEvent) => void` | Emitted when the link is clicked. |

## Slots

| Name | Description |
| --- | --- |
| default | Default slot |
| prefix | Content rendered before the label |
| suffix | Content rendered after the label, alongside the external-link icon |
