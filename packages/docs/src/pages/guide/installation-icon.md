# Installation Icon

?> PXD's own components draw their icons from `@tabler/icons-vue`, which PXD declares as a runtime dependency, so those icons work without installing anything. Your own code has to declare the package before importing from it.

[@tabler/icons-vue](https://www.npmjs.com/package/@tabler/icons-vue){target="_blank"} is the set PXD draws with, so an icon you pick from it matches the library's own.

## Install

<div class="h-5 w-max min-w-20 bg-gray-100 rounded-[3px]">

[![](https://img.shields.io/npm/v/@tabler/icons-vue.svg)](https://www.npmjs.com/package/@tabler/icons-vue){target="_blank"}

</div>

```bash
pnpm install @tabler/icons-vue
```

Import from an icon's own path, never from the package root: the root entry carries all of the set's icons and would pull them all into the bundle.

## Import on demand

```html
<script setup>
  import IconAccessibility from '@tabler/icons-vue/icons/IconAccessibility'
</script>

<template>
  <IconAccessibility class="size-em" />
</template>
```

## Dev reloads

In dev, Vite treats every `@tabler/icons-vue/icons/*` path as a separate dependency, so the first visit to a lazily loaded page that imports a new icon re-optimizes dependencies and reloads the page. Add the PXD plugin to serve icons as virtual modules instead:

```js
// vite.config.ts
import { defineConfig } from 'vite'
import tablerIcons from 'pxd/tabler-icons'

export default defineConfig({
  plugins: [tablerIcons()],
})
```

## Sizing

Tabler icons carry `width="24" height="24"` unless told otherwise, so size one at its call site: `size-em` makes it follow the text around it, and any other `size-*` utility sets it outright.

```html
<template>
  <IconAccessibility class="size-em" />
</template>
```

## Browse

[icones.js.org](https://icones.js.org/collection/tabler){target="_blank"} lists the whole set with search, and copies the import path for the icon you pick.
