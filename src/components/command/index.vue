<script lang="ts" setup>
import type { ListOptionSelected } from '../list/types'
import type { CommandCloseReason, CommandEmits, CommandProps } from './types'
import { computed, nextTick, shallowRef, watch } from 'vue'
import { optionItems } from '../../agent/items.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useListKeyboardController } from '../../composables/_internal/use-list-keyboard-controller.js'
import { useListSearch } from '../../composables/_internal/use-list-search.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { PRESET_MEDIA_QUERIES, useMediaQuery } from '../../composables/use-media-query.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getUniqueId } from '../../utils/helper.js'
import PList from '../list/index.vue'
import PModal from '../modal/index.vue'

defineOptions({
  name: 'PCommand',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<CommandProps>(), {
  width: '40rem',
  modelValue: false,
  placeholder: '',
  closeOnSelect: true,
  closeOnPressEscape: true,
  closeOnOutsideClick: true,
})

const emits = defineEmits<CommandEmits>()

const uniqueId = getUniqueId()
const listId = getUniqueId('command-list')
// The dialog says which way it closed; the menu passes that on instead of assuming.
let closeReason: CommandCloseReason = 'close-press'

const filterKeyword = shallowRef('')
const listRef = shallowRef<InstanceType<typeof PList>>()

const configProvider = useConfigProvider()
const { modelValue, change } = useModelValue(props, emits)
const isSmallScreen = useMediaQuery(PRESET_MEDIA_QUERIES.IS_XS)
const { listOptions, pending } = useListSearch(() => props.options ?? [], filterKeyword, {
  filterMethod: () => props.filterMethod,
  remoteFilter: () => props.remoteFilter,
})

/** Shared by both branches of the list, so they cannot drift apart. */
const listProps = computed(() => ({
  id: listId,
  virtual: props.virtual,
  options: listOptions.value,
  loading: pending.value,
  defaultActiveIndex: 0,
  emptyText: `${configProvider.locale.results.searchText} "${filterKeyword.value}"`,
  class: 'sm:max-h-100 h-full overflow-auto',
}))

const { onKeydown: onListKeydown } = useListKeyboardController({
  enabled: () => modelValue.value,
  onCommand: (command) => listRef.value?.dispatch(command) ?? false,
  keymap: {
    ArrowDown: 'next',
    ArrowUp: 'previous',
    Enter: 'activate',
    Home: 'first',
    End: 'last',
  },
})
useAgentNode({
  name: 'command',
  // The list inside reports them while it is on the page, and a step reaches it there.
  items: () => (listRef.value ? [] : optionItems(listOptions.value)),
  state: () => ({ open: modelValue.value, query: filterKeyword.value }),
  pending: () => pending.value,
  actions: {
    setOpen: (open) => {
      change(Boolean(open), { reason: 'api' })
    },
    setQuery: (query) => {
      filterKeyword.value = query == null ? '' : String(query)
    },
  },
})

function onDialogClose(reason: CommandCloseReason) {
  closeReason = reason
  emits('close', reason)
}

function onModelUpdate(open: boolean) {
  change(open, { reason: open ? 'trigger-press' : closeReason })
}
function onModalKeydown(ev: KeyboardEvent) {
  // On small screens the modal wrapper owns the focus, not the input.
  if (ev.target === ev.currentTarget) {
    onListKeydown(ev)
  }
}

function hideModal() {
  filterKeyword.value = ''
  emits('hide')
}

function showModal() {
  emits('show')
}

function closeModal(reason: CommandCloseReason = 'close-press') {
  emits('close', reason)
  change(false, { reason })
}

function onListItemSelect(item: ListOptionSelected) {
  emits('select', item)

  if (props.closeOnSelect) {
    closeModal('item-press')
  }
}

watch(listOptions, async () => {
  await nextTick()
  listRef.value?.setFirstAsActive()
})
</script>

<template>
  <PModal
    data-command
    :model-value="modelValue"
    @update:model-value="onModelUpdate"
    @close="onDialogClose"
    :width="width"
    class="pxd-command max-sm:h-full"
    content-class="!p-0 overflow-hidden"
    wrapper-class="sm:top-1/8 sm:translate-y-0"
    :initial-focus="!isSmallScreen"
    :close-on-press-escape="closeOnPressEscape"
    :close-on-outside-click="closeOnOutsideClick"
    v-bind="$attrs"
    @keydown="onModalKeydown"
    @show="showModal"
    @hide="hideModal"
  >
    <template #header>
      <label
        :for="uniqueId"
        class="px-4 py-3 -mx-5 -mbs-5 gap-2 flex items-center border-b bg-background-100"
      >
        <input
          :id="uniqueId"
          v-model="filterKeyword"
          :placeholder="placeholder"
          aria-autocomplete="list"
          :aria-controls="listId"
          :aria-label="placeholder || undefined"
          role="combobox"
          aria-expanded="true"
          :aria-activedescendant="listRef?.activeItemId"
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          type="text"
          name="command-filter-input"
          class="h-7 text-base flex-1 shrink-0 appearance-none border-none bg-transparent font-inherit text-foreground outline-none"
          @keydown="onListKeydown"
        />

        <button
          type="button"
          class="px-1.5 h-5 text-xs shrink-0 cursor-pointer appearance-none rounded-sm border bg-background-100 self-focus-ring hover:bg-background-hover active:bg-background-active motion-safe:transition-colors"
          @click="closeModal('close-press')"
        >
          <kbd class="font-sans appearance-none">Esc</kbd>
        </button>
      </label>
    </template>

    <PList v-if="$slots.item" ref="listRef" v-bind="listProps" @change="onListItemSelect">
      <template #item="itemSlotProps">
        <slot name="item" v-bind="itemSlotProps" />
      </template>
    </PList>

    <!-- Without the caller's item slot the list keeps no slot at all, so a re-render of this
         component that leaves its props alone is skipped instead of patching every row. -->
    <PList v-else ref="listRef" v-bind="listProps" @change="onListItemSelect" />

    <slot name="footer" />
  </PModal>
</template>
