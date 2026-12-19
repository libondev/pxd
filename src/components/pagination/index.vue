<script lang="ts" setup>
import type { ComponentSize } from '../../types/shared/props'
import type { ListModelValue, ListOptions } from '../list/types'
import type { PaginationEmits, PaginationProps } from './types'
import IconChevronRight from '@tabler/icons-vue/icons/IconChevronRight'
import { computed, ref, watch } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { BASIC_HEIGHTS, SIZE_TEXT_CLASS } from '../../constants/size.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { isCompositionKeydown } from '../../utils/event.js'
import { clampValue } from '../../utils/format.js'
import PSelect from '../select/index.vue'

defineOptions({
  name: 'PPagination',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<PaginationProps>(), {
  modelValue: 1,
  pageSize: 10,
  total: 0,
  disabled: false,
  showPageSize: true,
  showQuickJumper: false,
  pageSizeOptions: () => [10, 25, 50, 100],
})
const emits = defineEmits<PaginationEmits>()

const internalPageSize = ref(props.pageSize)
const pageCount = computed(() =>
  Math.max(1, Math.trunc(props.pageCount ?? Math.ceil(props.total / props.pageSize))),
)
const currentPage = computed(() => clampPage(props.modelValue))
const pageInput = ref(String(currentPage.value))
const pageItems = computed<(number | 'ellipsis-left' | 'ellipsis-right')[]>(() => {
  if (pageCount.value <= 7) {
    return Array.from({ length: pageCount.value }, (_, index) => index + 1)
  }

  if (currentPage.value <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis-right', pageCount.value]
  }

  if (currentPage.value >= pageCount.value - 3) {
    return [
      1,
      'ellipsis-left',
      pageCount.value - 4,
      pageCount.value - 3,
      pageCount.value - 2,
      pageCount.value - 1,
      pageCount.value,
    ]
  }

  return [
    1,
    'ellipsis-left',
    currentPage.value - 1,
    currentPage.value,
    currentPage.value + 1,
    'ellipsis-right',
    pageCount.value,
  ]
})

const configProvider = useConfigProvider()

const mappedPageSizeOptions = computed<ListOptions>(() => {
  const label = configProvider.locale.pagination.perPage

  return props.pageSizeOptions.map((size) => ({
    label: String(size) + label,
    value: size,
  }))
})
const pagesBtnSize = computed(() => {
  const inheritSize = props.size || configProvider.size

  return {
    sm: 'xs',
    md: 'sm',
    lg: 'md',
  }[inheritSize] as ComponentSize
})
const pageItemClass = computed(
  () => `${BASIC_HEIGHTS[pagesBtnSize.value]} ${SIZE_TEXT_CLASS[pagesBtnSize.value]}`,
)

useAgentNode({
  name: 'pagination',
  state: () => ({
    value: currentPage.value,
    pageCount: pageCount.value,
    pageSize: internalPageSize.value,
    total: props.total,
    disabled: props.disabled,
  }),
  actions: {
    setValue: (page) => setPage(clampPage(Number(page))),
    setPageSize: (size) => {
      const next = Number(size)

      if (!props.pageSizeOptions.includes(next)) {
        throw new Error(`pagination takes one of ${props.pageSizeOptions.join(', ')}, not ${next}.`)
      }

      internalPageSize.value = next
      onPageSizeChange(next)
    },
  },
})

function clampPage(page: number) {
  return clampValue(Math.round(page), 1, pageCount.value)
}

function setPage(page: number) {
  const nextPage = clampPage(page)

  if (!props.disabled && nextPage !== props.modelValue) {
    emits('update:model-value', nextPage)
  }
}

function submitPageInput() {
  const page = Number(pageInput.value)

  if (!Number.isInteger(page)) {
    pageInput.value = String(currentPage.value)
    return
  }

  const nextPage = clampPage(page)
  pageInput.value = String(nextPage)
  setPage(nextPage)
}

function onPageInputKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !isCompositionKeydown(event)) {
    submitPageInput()
  }
}

function onPageSizeChange(value: ListModelValue) {
  emits('update:page-size', Number(value))
}

watch(currentPage, (page) => {
  pageInput.value = String(page)
})

watch(
  () => props.pageSize,
  (value) => {
    internalPageSize.value = value
  },
)

watch(pageCount, () => {
  if (props.modelValue !== currentPage.value) {
    emits('update:model-value', currentPage.value)
  }
})
</script>

<template>
  <nav
    data-pagination
    class="pxd-pagination gap-1.5 inline-flex w-full max-w-full items-center"
    :aria-label="configProvider.locale.pagination.label"
    :aria-disabled="disabled"
    v-bind="$attrs"
  >
    <button
      type="button"
      class="pxd-pagination--prev inline-flex aspect-square items-center justify-center rounded-md border border-transparent self-focus-ring outline-none enabled:cursor-pointer enabled:hover:bg-background-hover enabled:hover:text-foreground enabled:active:bg-background-active disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-100 disabled:text-gray-700 motion-safe:transition-colors"
      :class="pageItemClass"
      :disabled="disabled || currentPage <= 1"
      :aria-label="configProvider.locale.pagination.prev"
      @click="setPage(currentPage - 1)"
    >
      <IconChevronRight class="size-em rotate-180" aria-hidden="true" />
    </button>

    <template v-for="item in pageItems" :key="item">
      <button
        v-if="typeof item === 'string'"
        type="button"
        class="pxd-pagination--ellipsis inline-flex aspect-square shrink-0 cursor-default items-center justify-center rounded-md disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-700 motion-safe:transition-colors"
        :class="pageItemClass"
        :disabled="disabled"
        aria-hidden="true"
      >
        …
      </button>

      <button
        v-else
        type="button"
        class="pxd-pagination--item inline-flex aspect-square shrink-0 items-center justify-center rounded-md self-focus-ring outline-none enabled:cursor-pointer disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-700 motion-safe:transition-colors"
        :class="[
          pageItemClass,
          item === currentPage
            ? 'font-medium bg-primary text-primary-foreground'
            : 'hover:bg-background-hover hover:text-foreground',
        ]"
        :aria-current="item === currentPage ? 'page' : undefined"
        :aria-label="configProvider.locale.pagination.page.replace('{value}', String(item))"
        :disabled="disabled"
        @click="setPage(item)"
      >
        {{ item }}
      </button>
    </template>

    <PSelect
      v-if="showPageSize"
      v-model="internalPageSize"
      class="w-max tabular-nums"
      :disabled="disabled"
      :size="pagesBtnSize"
      :options="mappedPageSizeOptions"
      @change="onPageSizeChange"
    />

    <input
      v-if="showQuickJumper"
      v-model="pageInput"
      type="number"
      :class="pageItemClass"
      class="pxd-pagination--jumper w-16 px-3 appearance-none rounded-md border border-border bg-background-100 text-center text-left text-foreground self-focus-ring outline-none disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-100 disabled:text-gray-700"
      :min="1"
      :max="pageCount"
      step="1"
      inputmode="numeric"
      :disabled="disabled"
      :aria-label="configProvider.locale.pagination.jumpTo"
      @blur="submitPageInput"
      @keydown="onPageInputKeydown"
    />

    <button
      type="button"
      class="pxd-pagination--next inline-flex aspect-square items-center justify-center rounded-md border border-transparent self-focus-ring outline-none enabled:cursor-pointer enabled:hover:bg-background-hover enabled:hover:text-foreground enabled:active:bg-background-active disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-100 disabled:text-gray-700 motion-safe:transition-colors"
      :class="pageItemClass"
      :disabled="disabled || currentPage >= pageCount"
      :aria-label="configProvider.locale.pagination.next"
      @click="setPage(currentPage + 1)"
    >
      <IconChevronRight class="size-em" aria-hidden="true" />
    </button>
  </nav>
</template>
