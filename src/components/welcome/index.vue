<script lang="ts" setup>
import type { WelcomeProps } from './types'

defineOptions({
  name: 'PWelcome',
  inheritAttrs: false,
})

defineProps<WelcomeProps>()
</script>

<template>
  <section
    data-welcome
    class="pxd-welcome gap-4 flex w-full flex-col items-center text-center"
    v-bind="$attrs"
  >
    <div v-if="$slots.icon" class="pxd-welcome--icon shrink-0">
      <slot name="icon" />
    </div>

    <div
      v-if="heading || $slots.heading || description || $slots.description"
      class="pxd-welcome--header gap-2 max-w-md flex flex-col items-center"
    >
      <h2
        v-if="heading || $slots.heading"
        class="pxd-welcome--heading text-2xl font-semibold tracking-tight text-balance break-words text-foreground"
      >
        <slot name="heading">{{ heading }}</slot>
      </h2>

      <p
        v-if="description || $slots.description"
        class="pxd-welcome--description text-sm text-pretty break-words text-foreground-secondary"
      >
        <slot name="description">{{ description }}</slot>
      </p>
    </div>

    <div v-if="$slots.default" class="pxd-welcome--content w-full">
      <slot />
    </div>
  </section>
</template>
