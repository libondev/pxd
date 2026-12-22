<script lang="ts" setup>
import type { SourcesProps } from './types'
import IconArrowUpRight from '@tabler/icons-vue/icons/IconArrowUpRight'
import IconGlobe from '@tabler/icons-vue/icons/IconGlobe'
import { computed } from 'vue'
import { useConfigProvider } from '../../contexts/config-provider.js'
import PDisclosure from '../disclosure/index.vue'

defineOptions({
  name: 'PSources',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<SourcesProps>(), {
  variant: 'default',
  expand: true,
})

const configProvider = useConfigProvider()

const words = computed(() => configProvider.locale.sources)

const heading = computed(() => {
  const labels = words.value.used

  return (props.data.length === 1 ? labels.one : labels.other).replace(
    '{count}',
    String(props.data.length),
  )
})
</script>

<template>
  <PDisclosure
    data-sources
    class="pxd-sources"
    :variant="variant"
    :expand="expand"
    summary-class="pxd-sources--trigger"
    unmount
    v-bind="$attrs"
  >
    <template #header>
      <IconGlobe aria-hidden="true" class="size-em shrink-0" />

      <span class="pxd-sources--title min-w-0 truncate">
        {{ heading }}
      </span>
    </template>

    <template #default="{ contentClass }">
      <div class="pxd-sources--content" :class="contentClass">
        <ul class="pxd-sources--list gap-1.5 flex flex-col">
          <li v-for="(source, index) in data" :key="source.url" class="pe-8">
            <a
              :href="source.url"
              target="_blank"
              rel="noreferrer"
              class="pxd-sources--link gap-1.5 text-sm flex w-max max-w-full cursor-pointer items-center rounded-sm text-foreground self-focus-ring hover:text-foreground motion-safe:transition-colors"
            >
              <span aria-hidden="true" class="shrink-0 text-foreground-secondary tabular-nums"
                >{{ index + 1 }}.</span
              >
              <span class="pxd-sources--link-title min-w-0 truncate">{{ source.title }}</span>
              <IconArrowUpRight aria-hidden="true" class="size-3.5 shrink-0" />
              <span class="sr-only">{{ words.newTab }}</span>
            </a>
          </li>
        </ul>
      </div>
    </template>
  </PDisclosure>
</template>
