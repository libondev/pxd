<script lang="ts" setup>
import type { ListModelValue } from '../list/types'
import type { DropdownEmits, DropdownProps } from './types'
import { computed, nextTick, shallowRef, watch } from 'vue'
import { optionItems } from '../../agent/items.js'
import { useAgentChange } from '../../composables/_internal/use-agent-change.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { changeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useListKeyboardController } from '../../composables/_internal/use-list-keyboard-controller.js'
import { useListSelection } from '../../composables/_internal/use-list-selection.js'
import { POPOVER_PANEL_CLASS } from '../../constants/popover-panel.js'
import { getElement } from '../../utils/dom.js'
import { isNil } from '../../utils/is.js'
import PList from '../list/index.vue'
import PPopover from '../popover/index.vue'

defineOptions({
  name: 'PDropdown',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<DropdownProps>(), {
  options: () => [],
  position: 'bottom-start',
})

const emits = defineEmits<DropdownEmits>()

const listRef = shallowRef<InstanceType<typeof PList>>()
const popoverVisible = shallowRef(false)

const notify = useAgentChange(emits)
const { selected, apply, reset, commit } = useListSelection({
  modelValue: () => props.modelValue,
  multiple: () => props.multiple,
  onUpdateModelValue: (value) => emits('update:model-value', value),
  onChange: (value) => notify(value, changeDetailsFor({ reason: 'item-press' })),
})

// Action dropdowns (no v-model) keep List uncontrolled so checkmarks never appear.
// Selection dropdowns forward the session `selected` that List already toggled.
const listModelValue = computed(() => {
  if (props.modelValue === undefined) {
    return undefined
  }

  return selected.value
})
/** Shared by both branches of the list, so they cannot drift apart. */
const listProps = computed(() => ({
  modelValue: listModelValue.value,
  options: props.options,
  multiple: props.multiple,
  virtual: props.virtual,
  class: 'max-h-68 h-full overflow-auto',
}))

const { onKeydown } = useListKeyboardController({
  enabled: () => popoverVisible.value,
  onCommand: (command) => listRef.value?.dispatch(command) ?? false,
  keymap: {
    ArrowDown: 'next',
    ArrowUp: 'previous',
    End: 'last',
    Enter: 'activate',
    Home: 'first',
    ' ': 'activate',
  },
})
useAgentNode({
  name: 'dropdown',
  namedBy: 'button',
  closed: true,
  owns: () => getElement(listRef),
  items: () => optionItems(props.options, selected.value),
  itemElement: (value) => listRef.value?.elementOf(value),
  state: () => ({ value: selected.value ?? null, open: popoverVisible.value }),
  actions: {
    setValue: (value) => {
      if (apply((value ?? null) as NonNullable<ListModelValue>)) {
        popoverVisible.value = false
        return
      }

      commit()
    },
    setOpen: (open) => {
      popoverVisible.value = Boolean(open)
    },
    toggle: () => {
      popoverVisible.value = !popoverVisible.value
    },
  },
})

function onListModelUpdate(value: ListModelValue) {
  if (isNil(value)) {
    return
  }

  if (apply(value)) {
    popoverVisible.value = false
  }
}

watch(popoverVisible, async (visible) => {
  if (visible) {
    reset()
    await nextTick()
    listRef.value?.focus()
    return
  }

  commit()
})
</script>

<template>
  <PPopover
    data-dropdown
    v-model="popoverVisible"
    class="pxd-dropdown"
    trigger="click"
    :disabled="disabled"
    :position="position"
    match-width
    :content-class="POPOVER_PANEL_CLASS"
    v-bind="$attrs"
    @wrapper-keydown="onKeydown"
  >
    <slot :popover-visible="popoverVisible" />

    <template #content>
      <PList
        v-if="$slots.item"
        ref="listRef"
        v-bind="listProps"
        @update:model-value="onListModelUpdate"
      >
        <template #item="itemSlotProps">
          <slot name="item" v-bind="itemSlotProps" />
        </template>
      </PList>

      <!-- Without the caller's item slot the list keeps no slot at all, so a re-render of this
           component that leaves its props alone is skipped instead of patching every row. -->
      <PList v-else ref="listRef" v-bind="listProps" @update:model-value="onListModelUpdate" />

      <div v-if="$slots.footer" class="pxd-dropdown--footer p-2 border-t">
        <slot name="footer" />
      </div>
    </template>
  </PPopover>
</template>
