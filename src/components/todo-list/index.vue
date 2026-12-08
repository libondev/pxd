<script lang="ts" setup>
import type { ComponentSize } from '../../types/shared/props'
import type {
  TodoListChangeDetail,
  TodoListEmits,
  TodoListItem,
  TodoListItemKey,
  TodoListProps,
  TodoListStats,
  TodoListStatus,
} from './types'
import IconCheck from '@tabler/icons-vue/icons/IconCheck'
import IconChevronRight from '@tabler/icons-vue/icons/IconChevronRight'
import IconList from '@tabler/icons-vue/icons/IconList'
import IconLoader from '@tabler/icons-vue/icons/IconLoader'
import IconMinus from '@tabler/icons-vue/icons/IconMinus'
import IconTrash from '@tabler/icons-vue/icons/IconTrash'
import { computed, shallowRef, useSlots, watch } from 'vue'
import { useAgentChange } from '../../composables/_internal/use-agent-change.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { changeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { useDetailsCollapse } from '../../composables/use-details-collapse.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import PButton from '../button/index.vue'

defineOptions({
  name: 'PTodoList',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<TodoListProps>(), {
  variant: 'default',
  data: () => [],
  readonly: false,
  expand: true,
})
const emits = defineEmits<TodoListEmits>()

const MARKER_CLASSES: Record<TodoListStatus, string> = {
  pending: 'border-2 border-gray-alpha-400',
  in_progress: '',
  completed: 'bg-teal-600 text-white',
  canceled: 'bg-gray-alpha-400 text-white',
}

const SIZE_CLASSES: Record<
  ComponentSize,
  {
    header: string
    marker: string
    meta: string
  }
> = {
  sm: {
    header: 'px-2.5 py-2',
    marker: 'p-0.75',
    meta: 'text-xs',
  },
  md: {
    header: 'px-2.5 py-2',
    marker: 'p-1',
    meta: 'text-xs',
  },
  lg: {
    header: 'px-3 py-2.5',
    marker: 'p-1.5',
    meta: 'text-sm',
  },
}

const NEXT_STATUS: Record<TodoListStatus, TodoListStatus> = {
  pending: 'in_progress',
  in_progress: 'completed',
  completed: 'pending',
  canceled: 'pending',
}

const innerValue = shallowRef<TodoListItem[] | undefined>(props.defaultValue)
const contentRef = shallowRef<HTMLElement>()

const currentItems = computed(() => props.modelValue ?? innerValue.value ?? props.data)

const stats = computed<TodoListStats>(() => {
  const items = currentItems.value
  const result: TodoListStats = {
    pending: 0,
    inProgress: 0,
    completed: 0,
    canceled: 0,
    total: items.length,
  }

  for (const item of items) {
    const status = resolveStatus(item)

    if (status === 'in_progress') {
      result.inProgress++
    } else if (status === 'completed') {
      result.completed++
    } else if (status === 'canceled') {
      result.canceled++
    } else {
      result.pending++
    }
  }

  return result
})
const summaryText = computed(() => {
  const { completed, canceled, total } = stats.value
  const active = total - canceled

  return active > 0 ? `${completed}/${active}` : ''
})
const canClear = computed(
  () => props.variant === 'default' && !props.readonly && currentItems.value.length > 0,
)

const notify = useAgentChange(emits)
const configProvider = useConfigProvider()

const computedSize = computed(() => props.size || configProvider.size)
const emptyText = computed(() => props.empty ?? configProvider.locale.results.noData)

const slots = useSlots()

const hasItemSlot = computed(() => !!slots.item)
const hasEmptySlot = computed(() => !!slots.empty)
const hasItemContentSlot = computed(() => !!slots['item-content'])

const { attrs, classes } = useTailwindVariant(
  {
    base: 'pxd-todo-list group/todo w-full max-w-full',
    variants: {
      size: {
        sm: 'text-sm',
        md: 'text-sm',
        lg: 'text-base',
      },
      variant: {
        default: 'rounded-xl border bg-background-100',
        simple: '',
      },
    },
  },
  {
    selection: () => ({ variant: props.variant, size: computedSize.value }),
  },
)

const { isOpen, detailsOpen, onToggleClick, onDetailsToggle } = useDetailsCollapse(
  contentRef,
  () => props.expand,
)
useAgentNode({
  name: 'todo-list',
  state: () => ({ ...stats.value }),
  actions: {
    start,
    complete,
    cancel,
    reset,
    clear,
  },
})

function resolveStatus(item: TodoListItem): TodoListStatus {
  return item.status ?? 'pending'
}
function commit(index: number, status: TodoListStatus) {
  const prev = currentItems.value[index]

  if (!prev) {
    return
  }

  const prevStatus = resolveStatus(prev)

  if (prevStatus === status) {
    return
  }

  const item: TodoListItem = { ...prev, status }
  const items = currentItems.value.map((current, i) => (i === index ? item : current))

  if (props.modelValue === undefined) {
    innerValue.value = items
  }

  const detail: TodoListChangeDetail = { item, index, status, prevStatus, items }

  notify(detail, changeDetailsFor({ reason: 'item-press' }))
  emits('update:model-value', items)
}

function onItemClick(index: number, item: TodoListItem) {
  if (props.readonly || item.disabled) {
    return
  }

  commit(index, NEXT_STATUS[resolveStatus(item)])
}

function resolveIndex(target: TodoListItemKey): number {
  const byId = currentItems.value.findIndex((item) => item.id === target)

  if (byId > -1) {
    return byId
  }

  return typeof target === 'number' ? target : -1
}

function setStatus(target: TodoListItemKey, status: TodoListStatus) {
  if (props.readonly) {
    return
  }

  const index = resolveIndex(target)

  if (index < 0 || index >= currentItems.value.length) {
    return
  }

  commit(index, status)
}

function start(target: TodoListItemKey) {
  setStatus(target, 'in_progress')
}

function complete(target: TodoListItemKey) {
  setStatus(target, 'completed')
}

function cancel(target: TodoListItemKey) {
  setStatus(target, 'canceled')
}

function reset(target: TodoListItemKey) {
  setStatus(target, 'pending')
}

function clear() {
  if (!canClear.value) {
    return
  }

  const prevItems = currentItems.value
  const first = prevItems[0]

  if (!first) {
    return
  }

  const items: TodoListItem[] = []

  if (props.modelValue === undefined) {
    innerValue.value = items
  }

  const detail: TodoListChangeDetail = {
    item: first,
    index: 0,
    status: resolveStatus(first),
    prevStatus: resolveStatus(first),
    items,
    prevItems,
  }

  notify(detail, changeDetailsFor({ reason: 'cleared' }))
  emits('clear', prevItems)
  emits('update:model-value', items)
}

function onClearClick() {
  clear()
}

function getToggleLabel() {
  return isOpen.value
    ? configProvider.locale.interaction.collapse
    : configProvider.locale.interaction.expand
}
function isSameItem(a: TodoListItem | undefined, b: TodoListItem | undefined): boolean {
  return (
    a?.id === b?.id &&
    a?.content === b?.content &&
    a?.description === b?.description &&
    a?.disabled === b?.disabled
  )
}

watch(
  () => props.data,
  (data) => {
    if (props.modelValue !== undefined) {
      return
    }

    // A fresh array with the same items is the parent re-rendering, not a new list: keep the
    // statuses the user already moved so a click does not snap back. Compare element-wise
    // because the parent may rebuild equal items on every render.
    const current = innerValue.value

    if (current && current.length === data.length) {
      let sameItems = true

      for (let i = 0; i < data.length; i++) {
        if (current[i] !== data[i] && !isSameItem(current[i], data[i])) {
          sameItems = false
          break
        }
      }

      if (sameItems) {
        return
      }
    }

    innerValue.value = data
  },
)

defineExpose({
  stats,
  start,
  complete,
  cancel,
  reset,
  clear,
})
</script>

<template>
  <details
    data-todo-list
    :class="classes"
    :open="detailsOpen"
    v-bind="attrs"
    @toggle="onDetailsToggle"
  >
    <summary
      class="pxd-todo-list--header group/todo gap-2 flex cursor-pointer touch-manipulation list-none appearance-none items-center border-none bg-transparent font-inherit self-focus-ring outline-none select-none"
      :class="
        variant === 'default'
          ? ['font-medium text-foreground', SIZE_CLASSES[computedSize].header]
          : 'w-max text-foreground-secondary hover:text-foreground motion-safe:transition-colors'
      "
      @click.prevent="onToggleClick"
    >
      <IconList aria-hidden="true" class="size-em shrink-0" />

      <span class="pxd-todo-list--title min-w-0 truncate">
        {{ heading }}
      </span>

      <span
        v-if="summaryText"
        class="pxd-todo-list--summary font-normal shrink-0 text-foreground-secondary"
        :class="SIZE_CLASSES[computedSize].meta"
        aria-live="polite"
      >
        {{ summaryText }}
      </span>

      <PButton
        v-if="canClear"
        icon-only
        size="xs"
        variant="ghost"
        class="pxd-todo-list--clear ml-auto shrink-0"
        :title="configProvider.locale.interaction.clear"
        :aria-label="configProvider.locale.interaction.clear"
        @click.prevent.stop="onClearClick"
      >
        <IconTrash class="size-em" aria-hidden="true" />
      </PButton>

      <PButton
        icon-only
        size="xs"
        variant="ghost"
        class="pxd-todo-list--toggle shrink-0"
        :class="{
          'ml-auto': variant === 'default' && !canClear,
          'opacity-0 group-hover:opacity-100': variant === 'simple',
        }"
        :title="getToggleLabel()"
        :aria-label="getToggleLabel()"
        :aria-expanded="isOpen"
        @click.prevent.stop="onToggleClick"
      >
        <IconChevronRight
          aria-hidden="true"
          class="size-em motion-safe:transition-transform"
          :class="{ 'rotate-90': isOpen }"
        />
      </PButton>
    </summary>

    <div
      ref="contentRef"
      class="grid grid-cols-[minmax(0,1fr)] overflow-hidden motion-safe:transition-[grid-template-rows]"
      :class="isOpen ? 'grid-rows-[minmax(0,1fr)]' : 'grid-rows-[minmax(0,0fr)]'"
    >
      <ul
        class="pxd-todo-list--content m-0 ps-2.5 py-2 gap-1 max-h-40 flex scrollbar-gutter-stable list-none flex-col overflow-y-auto"
        :class="{
          'border-t': variant === 'default',
          'ms-1.5 mbs-1.5 border-l': variant === 'simple',
        }"
      >
        <li v-if="currentItems.length === 0" class="pxd-todo-list--empty text-foreground-secondary">
          <slot v-if="hasEmptySlot" name="empty" />
          <template v-else>{{ emptyText }}</template>
        </li>

        <template v-for="(item, index) in currentItems" :key="item.id ?? index">
          <li
            v-if="hasItemSlot"
            class="pxd-todo-list--item gap-2 flex items-center"
            :data-status="resolveStatus(item)"
            @click="onItemClick(index, item)"
          >
            <slot
              name="item"
              :item="item"
              :index="index"
              :status="resolveStatus(item)"
              :toggle="() => onItemClick(index, item)"
            />
          </li>

          <li
            v-else
            class="pxd-todo-list--item gap-2 flex items-center"
            :class="{
              'cursor-pointer': !readonly && !item.disabled,
              'opacity-50': item.disabled,
            }"
            :data-status="resolveStatus(item)"
            @click="onItemClick(index, item)"
          >
            <button
              class="pxd-todo-list--indicator p-0 block size-em shrink-0 border-none bg-transparent leading-none text-inherit self-focus-ring"
              type="button"
              :disabled="readonly || item.disabled"
              :aria-label="item.content == null ? undefined : String(item.content)"
              @click.stop="onItemClick(index, item)"
            >
              <IconLoader
                aria-hidden="true"
                v-if="resolveStatus(item) === 'in_progress'"
                class="motion-safe:animate-spin block size-full text-blue-900"
              />

              <span
                v-else
                class="pxd-todo-list--marker block size-full rounded-full"
                :class="[MARKER_CLASSES[resolveStatus(item)], SIZE_CLASSES[computedSize].marker]"
              >
                <IconCheck
                  aria-hidden="true"
                  v-if="resolveStatus(item) === 'completed'"
                  class="block size-full"
                />
                <IconMinus
                  aria-hidden="true"
                  v-else-if="resolveStatus(item) === 'canceled'"
                  class="block size-full"
                />
              </span>
            </button>

            <div class="pxd-todo-list--body min-w-0 flex-1">
              <div v-if="hasItemContentSlot" class="pxd-todo-list--text min-w-0">
                <slot
                  name="item-content"
                  :item="item"
                  :index="index"
                  :status="resolveStatus(item)"
                />
              </div>

              <template v-else>
                <div
                  class="pxd-todo-list--text min-w-0"
                  :class="{
                    'text-foreground-secondary line-through': resolveStatus(item) === 'completed',
                  }"
                >
                  {{ item.content }}
                </div>

                <div
                  v-if="item.description"
                  :class="{ 'line-through': resolveStatus(item) === 'completed' }"
                  class="pxd-todo-list--description text-xs mbs-0.5 text-foreground-secondary"
                >
                  {{ item.description }}
                </div>
              </template>
            </div>
          </li>
        </template>
      </ul>
    </div>
  </details>
</template>
