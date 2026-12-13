<script lang="ts" setup>
import type { ListKeyboardMap } from '../../composables/_internal/use-list-keyboard-controller'
import type { ListModelValue, ListOption } from '../list/types'
import type { SelectChangeReason, SelectEmits, SelectProps } from './types'
import type { ClassValue } from 'cn'
import type { ComponentPublicInstance } from 'vue'
import IconChevronDown from '@tabler/icons-vue/icons/IconChevronDown'
import IconX from '@tabler/icons-vue/icons/IconX'
import { cn } from 'cn'
import { computed, nextTick, shallowRef, useAttrs, watch } from 'vue'
import { optionItems } from '../../agent/items.js'
import { useAgentChange } from '../../composables/_internal/use-agent-change.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { changeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useFormControl } from '../../composables/_internal/use-form-control.js'
import { useListKeyboardController } from '../../composables/_internal/use-list-keyboard-controller.js'
import { useListSearch } from '../../composables/_internal/use-list-search.js'
import { useListSelection } from '../../composables/_internal/use-list-selection.js'
import {
  isListOptionGroup,
  resolveOptionByValue,
  useSelectedListItems,
} from '../../composables/_internal/use-selected-list-item.js'
import { POPOVER_PANEL_CLASS } from '../../constants/popover-panel.js'
import { SIZE_TEXT_CLASS } from '../../constants/size.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getElement } from '../../utils/dom.js'
import { toArray } from '../../utils/format.js'
import { getUniqueId } from '../../utils/helper.js'
import { isNil } from '../../utils/is.js'
import PButton from '../button/index.vue'
import PList from '../list/index.vue'
import PPopover from '../popover/index.vue'

defineOptions({
  name: 'PSelect',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<SelectProps>(), {
  suffixIcon: true,
  clearable: false,
  matchWidth: true,
  searchPlaceholder: 'Search...',
})
const emits = defineEmits<SelectEmits>()

const listId = getUniqueId('select-list')
const searchInputId = getUniqueId('select-search')
const triggerId = getUniqueId('select-trigger')
const valueId = getUniqueId('select-value')
const FILTERABLE_KEYMAP: ListKeyboardMap = {
  ArrowDown: 'next',
  ArrowUp: 'previous',
  Enter: 'activate',
  Home: 'first',
  End: 'last',
}

const DEFAULT_KEYMAP: ListKeyboardMap = {
  ...FILTERABLE_KEYMAP,
  ' ': 'activate',
}
// While the panel is open and focus still sits on the trigger, only navigation is forwarded.
const NAVIGATION_KEYS = new Set(['ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])
let changeReason: SelectChangeReason = 'item-press'

const popoverVisible = shallowRef(false)
const buttonRef = shallowRef<ComponentPublicInstance>()
const listRef = shallowRef<InstanceType<typeof PList>>()
const searchInputRef = shallowRef<HTMLInputElement>()

const filterKeyword = shallowRef('')
const createdOptions = shallowRef<ListOption[]>([])

const hasValue = computed(() => {
  const value = props.modelValue

  return props.multiple ? Array.isArray(value) && value.length > 0 : !isNil(value) && value !== ''
})

const mergedOptions = computed(() => {
  const options = props.options ?? []

  if (!createdOptions.value.length) {
    return options
  }

  const created = createdOptions.value.filter(
    (option) => !resolveOptionByValue(options, option.value),
  )

  return created.length ? [...options, ...created] : options
})

const {
  id: controlId,
  invalid: isInvalid,
  disabled: isDisabled,
  required: isRequired,
  describedBy,
  labelId,
} = useFormControl({
  id: () => props.id,
  fallbackId: triggerId,
  invalid: () => props.invalid,
  disabled: () => props.disabled,
})

const showClear = computed(() => props.clearable && hasValue.value && !isDisabled.value)

const notify = useAgentChange(emits)
// Resolved from the full options so a selected item that the filter drops still has a label.
const selectedItems = useSelectedListItems(
  () => mergedOptions.value,
  () => props.modelValue,
)

const translatedLabel = computed(() => {
  if (props.labelFormat) {
    return props.labelFormat(selectedItems.value)
  }

  return selectedItems.value.map((item) => item.label).join(', ')
})

const configProvider = useConfigProvider()

const computedSize = computed(() => props.size || configProvider.size)
/**
 * The panel stays blank until the keyword explains the emptiness; `''` says so explicitly,
 * because `undefined` would fall back to the list's own "no data" copy.
 */
const emptyText = computed(() => {
  if (props.emptyText !== undefined) {
    return props.emptyText
  }

  return filterKeyword.value
    ? `${configProvider.locale.results.searchText} "${filterKeyword.value}"`
    : ''
})

const attrs = useAttrs()

const rootClass = computed(() =>
  cn(
    'pxd-select relative flex w-full max-w-full',
    SIZE_TEXT_CLASS[computedSize.value],
    isInvalid.value && 'is-error',
    attrs.class as ClassValue,
  ),
)

const popoverAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs

  return rest
})

// Single mode commits on pick and closes; multiple mode stays open and commits `change`
// once when the popover closes, so a round of toggles is one event.
const {
  selected,
  apply,
  reset,
  commit,
  clear: clearSelection,
} = useListSelection({
  modelValue: () => props.modelValue,
  multiple: () => props.multiple,
  onUpdateModelValue: (value) => emits('update:model-value', value),
  onChange: (value) => notify(value, changeDetailsFor({ reason: changeReason })),
  onClear: (value) => notify(value, changeDetailsFor({ reason: 'cleared' })),
})
const { onKeydown } = useListKeyboardController({
  enabled: () => popoverVisible.value,
  onCommand: (command) => listRef.value?.dispatch(command) ?? false,
  keymap: () => (props.filterable ? FILTERABLE_KEYMAP : DEFAULT_KEYMAP),
})
const { listOptions, pending, error, retry } = useListSearch(
  () => mergedOptions.value,
  filterKeyword,
  {
    filterMethod: () => props.filterMethod,
    remoteFilter: () => props.remoteFilter,
  },
)

const createOption = computed<ListOption | null>(() => {
  const keyword = filterKeyword.value.trim()

  if (!props.allowCreate || !keyword || listOptions.value.length > 0) {
    return null
  }

  return {
    label: configProvider.locale.select.create.replace('{value}', keyword),
    value: keyword,
  }
})

const displayOptions = computed(() =>
  createOption.value ? [createOption.value, ...listOptions.value] : listOptions.value,
)
/** Shared by both branches of the list, so they cannot drift apart. */
const listProps = computed(() => ({
  id: listId,
  modelValue: selected.value,
  options: displayOptions.value,
  loading: pending.value,
  failed: Boolean(error.value),
  emptyText: emptyText.value,
  multiple: props.multiple,
  virtual: props.virtual,
  loop: !props.filterable,
  defaultActiveIndex: props.filterable ? 0 : -1,
  class: 'max-h-68 min-h-0 h-full flex-1 overflow-auto',
}))

useAgentNode({
  name: 'select',
  namedBy: 'button',
  closed: true,
  el: () => getElement(buttonRef),
  owns: () => getElement(listRef),
  items: () => optionItems(mergedOptions.value, selected.value),
  itemElement: (value) => listRef.value?.elementOf(value),
  state: () => ({
    value: selected.value ?? null,
    open: popoverVisible.value,
    multiple: props.multiple ?? false,
  }),
  pending: () => pending.value,
  error: () => error.value,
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

function onSearchInput(ev: Event) {
  filterKeyword.value = (ev.target as HTMLInputElement).value
}

function clear() {
  clearSelection()
  popoverVisible.value = false

  // Clearing removes the control that was just pressed; focus belongs back on the trigger.
  getElement(buttonRef)?.focus()
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (isDisabled.value) {
    return
  }

  // Focus can stay on the trigger while the panel is open; the list still owns navigation.
  // Enter and Space stay native so the button cannot toggle again after a selection.
  if (popoverVisible.value) {
    if (NAVIGATION_KEYS.has(event.key)) {
      onKeydown(event)
    }

    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    popoverVisible.value = true
  }
}

function onRetry() {
  retry()
  emits('retry')
}

function addCreatedOption(option: ListOption) {
  if (createdOptions.value.some((item) => item.value === option.value)) {
    return
  }

  createdOptions.value = [...createdOptions.value, option]
}

function onListUpdate(next: ListModelValue) {
  if (isNil(next)) {
    return
  }

  const created = createOption.value
  const isCreated =
    created !== null &&
    (Array.isArray(next) ? next.includes(created.value) : next === created.value)

  if (created && isCreated) {
    addCreatedOption({ label: created.value, value: created.value })
    filterKeyword.value = ''
  }

  if (apply(next)) {
    popoverVisible.value = false
  }
}

function selectAll(): void {
  if (!props.multiple || isDisabled.value) {
    return
  }

  const source = popoverVisible.value ? selected.value : props.modelValue
  const current = [...new Set(toArray(source))] as ListOption['value'][]
  const next = [...current]
  const seen = new Set(current)

  for (const entry of listOptions.value) {
    const entries = isListOptionGroup(entry) ? entry.options : [entry]

    for (const option of entries) {
      if (!option.disabled && !seen.has(option.value)) {
        seen.add(option.value)
        next.push(option.value)
      }
    }
  }

  if (next.length === current.length) {
    return
  }

  changeReason = 'api'
  try {
    apply(next)
    commit()
  } finally {
    changeReason = 'item-press'
  }
}

watch(popoverVisible, async (visible) => {
  if (!visible) {
    filterKeyword.value = ''
    commit()
    return
  }

  reset()
  await nextTick()

  if (props.filterable) {
    searchInputRef.value?.focus({ preventScroll: true })
    return
  }

  listRef.value?.focus()
})

watch(displayOptions, async () => {
  await nextTick()
  listRef.value?.setFirstAsActive()
})

defineExpose({
  selectAll,
})
</script>

<template>
  <div :class="rootClass" :style="attrs.style">
    <PPopover
      data-select
      as-child
      v-model="popoverVisible"
      aria-haspopup="listbox"
      v-bind="popoverAttrs"
      trigger="click"
      :match-width="matchWidth"
      :shrink-height="!filterable"
      :shrink-width="!filterable"
      :initial-focus="filterable"
      :disabled="isDisabled"
      :content-class="POPOVER_PANEL_CLASS"
      @wrapper-keydown="onKeydown"
    >
      <PButton
        ref="buttonRef"
        class="relative max-w-full [&>[data-button-content]]:flex-1 [&>[data-button-content]]:justify-start"
        align="left"
        full-width
        :id="controlId"
        :aria-invalid="isInvalid || undefined"
        :aria-required="isRequired || undefined"
        :aria-describedby="describedBy || undefined"
        :aria-labelledby="labelId ? `${labelId} ${valueId}` : undefined"
        :class="[triggerClass, { 'text-gray-600': !translatedLabel, 'pe-8': showClear }]"
        :variant="variant"
        :shape="shape"
        :size="computedSize"
        :disabled="isDisabled"
        @keydown="onTriggerKeydown"
      >
        <template v-if="$slots.prefix" #prefix>
          <slot name="prefix" />
        </template>

        <div :id="valueId" class="truncate">
          <template v-if="translatedLabel">
            <slot :label="translatedLabel">{{ translatedLabel }}</slot>
          </template>
          <template v-else>
            {{ placeholder }}
          </template>
        </div>

        <template #suffix>
          <slot name="suffix">
            <IconChevronDown
              aria-hidden="true"
              v-if="suffixIcon && !showClear"
              class="size-em text-foreground-secondary motion-safe:transition-transform"
              :class="{ 'rotate-180': popoverVisible }"
            />
          </slot>
        </template>
      </PButton>

      <template #content>
        <label
          v-if="filterable"
          :for="searchInputId"
          class="px-2.5 py-1.5 gap-2 flex items-center border-b bg-background-100"
        >
          <input
            :id="searchInputId"
            ref="searchInputRef"
            :value="filterKeyword"
            type="text"
            role="combobox"
            autocomplete="off"
            autocorrect="off"
            spellcheck="false"
            aria-autocomplete="list"
            inputmode="search"
            :aria-controls="listId"
            :aria-expanded="popoverVisible"
            :aria-disabled="isDisabled"
            :aria-activedescendant="listRef?.activeItemId"
            :placeholder="searchPlaceholder"
            class="pxd-select--search h-7 min-w-0 text-sm flex-1 appearance-none border-none bg-transparent font-inherit text-foreground outline-none"
            @input="onSearchInput"
            @keydown="onKeydown"
          />
        </label>

        <PList
          v-if="$slots.item"
          ref="listRef"
          v-bind="listProps"
          @update:model-value="onListUpdate"
          @retry="onRetry"
        >
          <template #item="itemSlotProps">
            <slot name="item" v-bind="itemSlotProps" />
          </template>
        </PList>

        <!-- Without the caller's item slot the list keeps no slot at all, so a re-render of this
             component that leaves its props alone is skipped instead of patching every row. -->
        <PList
          v-else
          ref="listRef"
          v-bind="listProps"
          @update:model-value="onListUpdate"
          @retry="onRetry"
        />

        <div v-if="$slots.footer" class="pxd-select--footer p-2 border-t">
          <slot name="footer" />
        </div>
      </template>
    </PPopover>

    <button
      v-if="showClear"
      type="button"
      :aria-label="configProvider.locale.interaction.clearSelection"
      class="pxd-select--clear p-1 end-2 absolute top-1/2 z-1 -translate-y-1/2 cursor-pointer appearance-none rounded-sm font-inherit text-foreground-secondary self-focus-ring outline-none hover:bg-background-hover hover:text-foreground active:bg-background-active motion-safe:transition-colors"
      @click.stop.prevent="clear"
      @pointerdown.prevent
    >
      <IconX aria-hidden="true" class="size-3" />
    </button>
  </div>
</template>

<style lang="postcss">
.pxd-select.is-error {
  .pxd-button:not(.is-disabled) {
    border-color: hsl(var(--color-red-900-value));
  }

  .pxd-button:not(.is-disabled):focus-visible {
    outline-color: hsl(var(--color-red-900-value));
  }
}
</style>
