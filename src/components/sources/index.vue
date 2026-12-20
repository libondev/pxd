<script lang="ts" setup>
import type { SourcesProps } from './types'
import IconArrowUpRight from '@tabler/icons-vue/icons/IconArrowUpRight'
import IconChevronRight from '@tabler/icons-vue/icons/IconChevronRight'
import IconGlobe from '@tabler/icons-vue/icons/IconGlobe'
import { computed, shallowRef } from 'vue'
import { useDetailsReveal } from '../../composables/_internal/use-details-reveal.js'
import { useConfigProvider } from '../../contexts/config-provider.js'

defineOptions({
  name: 'PSources',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<SourcesProps>(), {
  variant: 'default',
  expand: true,
})

const contentRef = shallowRef<HTMLElement>()

const configProvider = useConfigProvider()

const words = computed(() => configProvider.locale.sources)

const heading = computed(() => {
  const labels = words.value.used

  return (props.data.length === 1 ? labels.one : labels.other).replace(
    '{count}',
    String(props.data.length),
  )
})

const { isOpen, detailsOpen, onToggleClick, onDetailsToggle, render } = useDetailsReveal(
  contentRef,
  () => props.expand,
)
</script>

<template>
  <details
    data-sources
    class="pxd-sources w-full max-w-full"
    :class="{ 'overflow-hidden rounded-lg border bg-background-100': variant === 'default' }"
    v-bind="$attrs"
    :open="detailsOpen"
    @toggle="onDetailsToggle"
  >
    <summary
      class="pxd-sources--trigger group gap-2 text-sm flex cursor-pointer touch-manipulation list-none appearance-none items-center self-focus-ring outline-none select-none"
      :class="{
        'font-medium ps-3 p-2.5 rounded-lg text-foreground': variant === 'default',
        'w-max rounded-sm text-foreground-secondary hover:text-foreground motion-safe:transition-colors':
          variant === 'simple',
      }"
      @click.prevent="onToggleClick"
    >
      <IconGlobe aria-hidden="true" class="size-em shrink-0" />

      <span class="pxd-sources--title min-w-0 truncate">
        {{ heading }}
      </span>

      <IconChevronRight
        aria-hidden="true"
        class="size-3.5 motion-safe:transition-transform-opacity"
        :class="{
          'rotate-90': isOpen,
          'me-1 ml-auto': variant === 'default',
          'opacity-0 group-hover:opacity-100': variant === 'simple',
        }"
      />
    </summary>

    <div
      ref="contentRef"
      class="grid grid-cols-[minmax(0,1fr)] overflow-hidden motion-safe:transition-[grid-template-rows]"
      :class="isOpen ? 'grid-rows-[minmax(0,1fr)]' : 'grid-rows-[minmax(0,0fr)]'"
    >
      <div
        v-if="render"
        class="pxd-sources--content"
        :class="{
          'p-3 border-t': variant === 'default',
          'ms-1.5 mbs-1.5 ps-3 py-1 border-l': variant === 'simple',
        }"
      >
        <ul class="pxd-sources--list m-0 gap-1.5 flex flex-col">
          <li v-for="source in data" :key="source.url" class="m-0!">
            <a
              :href="source.url"
              target="_blank"
              rel="noreferrer"
              class="pxd-sources--link gap-1.5 text-sm flex w-max max-w-full cursor-pointer items-center rounded-sm text-foreground-secondary self-focus-ring hover:text-foreground motion-safe:transition-colors"
            >
              <span class="pxd-sources--link-title min-w-0 truncate">{{ source.title }}</span>
              <IconArrowUpRight aria-hidden="true" class="size-3.5 shrink-0" />
              <span class="sr-only">{{ words.newTab }}</span>
            </a>
          </li>
        </ul>
      </div>
    </div>
  </details>
</template>
