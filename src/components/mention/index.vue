<script lang="ts" setup>
import type { ListOptionSelected, ListOptions } from '../list/types'
import type {
  MentionData,
  MentionEmits,
  MentionOptionSelected,
  MentionProps,
  MentionSelectPayload,
} from './types'
import { computed, nextTick, shallowRef, useSlots, watch } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useFormControl } from '../../composables/_internal/use-form-control.js'
import { useListKeyboardController } from '../../composables/_internal/use-list-keyboard-controller.js'
import { useMention } from '../../composables/_internal/use-mention.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { POPOVER_PANEL_CLASS } from '../../constants/popover-panel.js'
import { BASIC_MIN_HEIGHTS, SIZE_TEXT_CLASS } from '../../constants/size.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { isCompositionKeydown } from '../../utils/event.js'
import { getUniqueId } from '../../utils/helper.js'
import {
  DEFAULT_TRIGGER,
  MENTION_PREFIX_ATTR,
  getMentionData,
  getMentionLabel,
  queryMentionElements,
} from '../../utils/mention-html.js'
import PList from '../list/index.vue'
import PPopover from '../popover/index.vue'

/** A chip's prefix slot state. Kept per chip element, so a surviving chip keeps its mounted slot. */
interface MentionChip {
  id: string
  target: HTMLElement
  key: string
  label: string
  trigger: string
  data?: MentionData
}

defineOptions({
  name: 'PMention',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<MentionProps>(), {
  modelValue: '',
  options: () => [],
  triggers: () => [DEFAULT_TRIGGER],
  placeholder: '',
  searchPlaceholder: 'Search...',
  filterDebounce: true,
  inlineQuery: false,
  disabled: false,
  closeOnPressEscape: true,
  submitOnEnter: true,
  rows: 1,
  autoGrow: true,
})

const emits = defineEmits<MentionEmits>()

const SIZES = {
  sm: {
    blockPadding: '0.3125rem',
    padding: '[--input-ip:0.5rem] [--input-bp:0.3125rem]',
    height: BASIC_MIN_HEIGHTS.sm,
  },
  md: {
    blockPadding: '0.46875rem',
    padding: '[--input-ip:0.75rem] [--input-bp:0.46875rem]',
    height: BASIC_MIN_HEIGHTS.md,
  },
  lg: {
    blockPadding: '0.6875rem',
    padding: '[--input-ip:0.75rem] [--input-bp:0.6875rem]',
    height: BASIC_MIN_HEIGHTS.lg,
  },
} as const

const EMPTY_TRIGGERS: [] = []
const LIST_KEYMAP = {
  ArrowDown: 'next',
  ArrowUp: 'previous',
  Enter: 'activate',
  Tab: 'activate',
  Home: 'first',
  End: 'last',
} as const

const listId = getUniqueId('mention-list')
const searchInputId = getUniqueId('mention-search')
// A hide caused by a press outside must not pull focus back out of wherever the user went.
let isHideFromOutsideClick = false
const chips = new WeakMap<HTMLElement, MentionChip>()

const editorWrapperRef = shallowRef<HTMLElement>()
const editorRef = shallowRef<HTMLElement>()
const listRef = shallowRef<InstanceType<typeof PList>>()
const searchInputRef = shallowRef<HTMLInputElement>()
const chipRecords = shallowRef<MentionChip[]>([])

const { modelValue, change } = useModelValue(props, emits)
const configProvider = useConfigProvider()

const computedSize = computed(() => props.size || configProvider.size)

const editorSizeStyle = computed(() => {
  const style: Record<string, string> = {}
  const vertical = `calc(${SIZES[computedSize.value].blockPadding} * 2)`

  if (props.rows > 1) {
    style.minHeight = `calc(${props.rows}lh + ${vertical})`
  }

  if (props.maxRows != null) {
    style.maxHeight = `calc(${props.maxRows}lh + ${vertical})`
    style.overflowY = 'auto'
  }

  if (!props.autoGrow) {
    style.height = `calc(${props.rows}lh + ${vertical})`
    style.overflowY = 'auto'
  }

  return style
})

const slots = useSlots()
const { disabled: isDisabled } = useFormControl({
  disabled: () => props.disabled,
})

const {
  isEmpty,
  isComposing,
  suggestVisible,
  activeTrigger,
  filterKeyword,
  listOptions,
  isPending,
  isEmptyResult,
  openSuggest,
  closeSuggest,
  setKeyword,
  insertMention,
  focus,
  blur,
  clear,
  setText,
  insertText,
  replaceQuery,
  restoreCaret,
  onBeforeInput,
  onInput,
  onKeydown,
  onPaste,
  onClick,
  onCopyOrCut,
  onCompositionStart,
  onCompositionEnd,
} = useMention({
  editorRef,
  modelValue: () => modelValue.value ?? '',
  triggers: () => props.triggers,
  disabled: () => isDisabled.value,
  submitOnEnter: () => props.submitOnEnter,
  inlineQuery: () => props.inlineQuery,
  filterDebounce: () => props.filterDebounce,
  filterMethod: () => props.filterMethod,
  remoteFilter: () => props.remoteFilter,
  resolveOptions,
  onEditorChange: syncChips,
  onUpdate: (html) => change(html, { reason: 'typed' }),
  onSubmit: (html) => emits('submit', html),
  onMentionClick: (payload) => emits('mention-click', payload),
  onMentionRemove: (payload) => emits('mention-remove', payload),
})

const shouldRenderList = computed(
  () => listOptions.value.length > 0 || isPending.value || isEmptyResult.value,
)

const emptyText = computed(
  () => props.emptyText ?? `${configProvider.locale.results.searchText} "${filterKeyword.value}"`,
)

/** Shared by both branches of the list, so they cannot drift apart. */
const listProps = computed(() => ({
  id: listId,
  loop: false,
  virtual: props.virtual,
  loading: isPending.value,
  options: listOptions.value,
  emptyText: emptyText.value,
  defaultActiveIndex: 0,
  class: 'max-h-68 min-h-0 h-full w-(--popover-trigger-width) flex-1 overflow-auto',
}))

const { onKeydown: onListKeydown } = useListKeyboardController({
  enabled: () => suggestVisible.value && !isPending.value,
  onCommand: (command) => listRef.value?.dispatch(command) ?? false,
  keymap: LIST_KEYMAP,
})

useAgentNode({
  name: 'mention',
  el: () => editorWrapperRef.value,
  state: () => ({ value: modelValue.value ?? '' }),
  actions: {
    setValue: (value) => setText(value == null ? '' : String(value)),
    insertText: (text) => insertText(String(text)),
    insertMention: (key, label, trigger, data) =>
      insertMention(String(key), String(label), trigger ?? undefined, data),
    replaceQuery: (text) => replaceQuery(String(text)),
    focus,
    blur,
    clear,
  },
})

function resolveOptions(trigger: string): ListOptions | Promise<ListOptions> {
  return typeof props.options === 'function' ? props.options(trigger) : props.options
}

function syncChips() {
  const editor = editorRef.value
  const next: MentionChip[] = []

  if (editor && slots.prefix) {
    for (const chip of queryMentionElements(editor)) {
      next.push(chips.get(chip) ?? mountChipPrefix(chip))
    }
  }

  // Typing only ever re-serializes the same chips, so the list keeps its identity and
  // Vue skips the render that would remount every slot.
  if (
    next.length !== chipRecords.value.length ||
    next.some((chip, i) => chip !== chipRecords.value[i])
  ) {
    chipRecords.value = next
  }
}

function mountChipPrefix(chip: HTMLElement): MentionChip {
  const target = document.createElement('span')
  target.setAttribute(MENTION_PREFIX_ATTR, '')
  // The prefix is decoration: it is not part of the chip's text, so it stays out of its name too.
  target.setAttribute('aria-hidden', 'true')
  chip.prepend(target)

  const record: MentionChip = {
    id: getUniqueId('mention-chip'),
    target,
    key: chip.getAttribute('key') ?? '',
    label: getMentionLabel(chip),
    trigger: chip.getAttribute('trigger') || DEFAULT_TRIGGER,
    data: getMentionData(chip),
  }

  chips.set(chip, record)
  return record
}

async function focusSearchInput() {
  await nextTick()
  searchInputRef.value?.focus({ preventScroll: true })
}

function onPopoverShow() {
  isHideFromOutsideClick = false

  if (!props.inlineQuery) {
    focusSearchInput()
  }
}

function onPopoverOutsideClick() {
  isHideFromOutsideClick = true
}

function onPopoverHide() {
  if (isHideFromOutsideClick) {
    isHideFromOutsideClick = false
    return
  }

  restoreCaret()
}

function onSearchInput(ev: Event) {
  setKeyword((ev.target as HTMLInputElement).value)
}

function onSearchKeydown(ev: KeyboardEvent) {
  if (ev.key === 'Escape' && props.closeOnPressEscape && !isCompositionKeydown(ev)) {
    ev.preventDefault()
    ev.stopPropagation()
    closeSuggest()
    return
  }

  onListKeydown(ev)
}

function onEditorKeydown(ev: KeyboardEvent) {
  if (props.inlineQuery && suggestVisible.value) {
    onSearchKeydown(ev)

    if (ev.defaultPrevented) {
      return
    }
  }

  onKeydown(ev)
}

function onOptionSelect(item: ListOptionSelected) {
  if (isPending.value) {
    return
  }

  const key = String(item.value ?? '')
  const label = String(item.label ?? key)
  const data = (item as MentionOptionSelected).data

  if (!key) {
    return
  }

  const payload: MentionSelectPayload = {
    key,
    label,
    trigger: activeTrigger.value || DEFAULT_TRIGGER,
    data,
    item,
  }

  emits('select', payload)

  if (props.beforeInsert?.(payload) === false) {
    closeSuggest()
    return
  }

  if (insertMention(key, label, payload.trigger, data)) {
    closeSuggest()
  }
}

watch(listOptions, async () => {
  if (!suggestVisible.value) {
    return
  }

  await nextTick()
  listRef.value?.setFirstAsActive()
})

defineExpose({
  focus,
  blur,
  clear,
  setText,
  insertText,
  insertMention,
  replaceQuery,
  openSuggest,
  closeSuggest,
})
</script>

<template>
  <PPopover
    data-mention
    as-child
    v-model="suggestVisible"
    class="w-full"
    position="bottom"
    :trigger="EMPTY_TRIGGERS"
    :shrink-height="false"
    :shrink-width="false"
    match-width
    :initial-focus="!inlineQuery"
    :return-focus="false"
    :disabled="isDisabled"
    :close-on-press-escape="closeOnPressEscape"
    v-bind="$attrs"
    :wrapper-class="wrapperClass"
    :content-class="[POPOVER_PANEL_CLASS, contentClass]"
    @show="onPopoverShow"
    @outside-click="onPopoverOutsideClick"
    @hide="onPopoverHide"
  >
    <div
      ref="editorWrapperRef"
      data-mention-editor
      class="pxd-mention relative w-full max-w-full rounded-md bg-background-100"
      :class="[
        SIZES[computedSize].padding,
        SIZE_TEXT_CLASS[computedSize],
        { 'is-disabled': isDisabled },
      ]"
      :data-disabled="isDisabled"
    >
      <span
        v-if="isEmpty && !isComposing && placeholder"
        class="pxd-mention--editor-placeholder inset-0 pointer-events-none absolute overflow-hidden px-(--input-ip) py-(--input-bp) text-gray-600 select-none"
        aria-hidden="true"
      >
        {{ placeholder }}
      </span>

      <div
        ref="editorRef"
        class="pxd-mention--editor pxd-input--border relative w-full max-w-full appearance-none rounded-inherit bg-transparent px-(--input-ip) py-(--input-bp) font-inherit break-all text-foreground outline-none motion-safe:transition-appearance"
        :class="[SIZES[computedSize].height, editorClass]"
        :style="editorSizeStyle"
        role="textbox"
        spellcheck="false"
        autocorrect="off"
        autocomplete="off"
        autocapitalize="off"
        aria-multiline="true"
        :contenteditable="isDisabled ? 'false' : 'true'"
        :data-empty="isEmpty"
        :data-disabled="isDisabled"
        :aria-placeholder="placeholder"
        :aria-disabled="isDisabled"
        v-bind="editorAttrs"
        @beforeinput="onBeforeInput"
        @input="onInput"
        @keydown="onEditorKeydown"
        @paste="onPaste"
        @click="onClick"
        @copy="onCopyOrCut"
        @cut="onCopyOrCut"
        @compositionstart="onCompositionStart"
        @compositionend="onCompositionEnd"
      />
      <template v-if="$slots.prefix">
        <Teleport v-for="chip in chipRecords" :key="chip.id" :to="chip.target">
          <slot
            name="prefix"
            :key="chip.key"
            :label="chip.label"
            :trigger="chip.trigger"
            :data="chip.data"
          />
        </Teleport>
      </template>
    </div>

    <template #content>
      <label
        v-if="!inlineQuery"
        :for="searchInputId"
        class="px-2.5 py-1.5 gap-2 flex items-center border-b bg-background-100"
      >
        <input
          :id="searchInputId"
          ref="searchInputRef"
          :value="filterKeyword"
          type="text"
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          role="combobox"
          inputmode="search"
          aria-autocomplete="list"
          :aria-controls="listId"
          :aria-expanded="suggestVisible"
          :aria-busy="isPending"
          :aria-disabled="isDisabled"
          :placeholder="searchPlaceholder"
          class="pxd-mention--search h-7 min-w-0 text-sm flex-1 appearance-none border-none bg-transparent font-inherit text-foreground outline-none"
          @input="onSearchInput"
          @keydown="onSearchKeydown"
        />

        <button
          type="button"
          class="px-1.5 h-5 text-xs shrink-0 cursor-pointer appearance-none rounded-sm border bg-background-100 self-focus-ring hover:bg-background-hover active:bg-background-active motion-safe:transition-colors"
          @click="closeSuggest"
        >
          <kbd class="font-sans appearance-none">Esc</kbd>
        </button>
      </label>

      <PList
        v-if="$slots.item"
        ref="listRef"
        v-show="shouldRenderList"
        v-bind="listProps"
        @change="onOptionSelect"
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
        v-show="shouldRenderList"
        v-bind="listProps"
        @change="onOptionSelect"
      />

      <div v-if="$slots.footer" class="pxd-mention--footer p-2 border-t">
        <slot name="footer" />
      </div>
    </template>
  </PPopover>
</template>

<style lang="postcss">
.pxd-mention--editor[data-disabled='true'] {
  cursor: not-allowed;
  color: var(--color-gray-700);
}

.pxd-mention--chip {
  display: inline-block;
  max-width: 100%;
  vertical-align: top;
  padding-inline: 0.125rem;
  color: var(--color-blue-900);
  border-radius: var(--radius-sm);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;

  [data-mention-prefix] {
    display: inline-flex;
    align-items: center;
    vertical-align: -0.15em;
    margin-inline-end: 0.125rem;
    pointer-events: none;
  }

  &:hover {
    background: var(--color-blue-200);
  }
}
</style>
