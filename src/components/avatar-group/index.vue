<script lang="ts" setup>
import type { AvatarGroupProps } from './types'
import { computed } from 'vue'
import { provideAvatarGroupContext } from '../../contexts/avatar.js'
import PAvatar from '../avatar/index.vue'

defineOptions({
  name: 'PAvatarGroup',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<AvatarGroupProps>(), {
  maxCount: 5,
  data: () => [],
})

const slicedData = computed(() => {
  const { maxCount, data } = props
  const visibleCount = Math.max(Math.min(maxCount, data.length), 1)

  return data.slice(0, visibleCount)
})

provideAvatarGroupContext({ props })
</script>

<template>
  <div data-avatar-group class="pxd-avatar-group flex flex-wrap items-center" v-bind="$attrs">
    <div
      v-for="(item, index) in slicedData"
      :key="`${item.src}-${index}`"
      class="group nth-[n+2]:-ms-3 flex"
    >
      <PAvatar
        :dimension="dimension"
        :src="item.src"
        :alt="item.alt"
        :loading="item.loading"
        class="group-hover:-translate-y-1 group-hover:shadow-lg ring-2 ring-background-100 group-hover:z-1 group-hover:scale-110 motion-safe:transition-appearance"
      />
    </div>

    <div class="group -ms-3 flex">
      <PAvatar
        v-if="slicedData.length < data.length"
        class="text-xs group-hover:-translate-y-1 group-hover:shadow-lg bg-gray-1000 text-gray-100 ring-2 ring-background-100 group-hover:z-1 group-hover:scale-110 motion-safe:transition-appearance"
      >
        +{{ data.length - slicedData.length }}
      </PAvatar>
    </div>
  </div>
</template>
