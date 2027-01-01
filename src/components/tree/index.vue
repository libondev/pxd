<script lang="ts" setup>
import type { ListKeyboardMap } from '../../composables/_internal/use-list-keyboard-controller'
import type { TreeFlatNode } from '../../composables/_internal/use-tree'
import type { ComponentValue } from '../../types/shared/props'
import type { TreeDropTarget, TreeEmits, TreeProps } from './types'
import { computed, onBeforeUpdate, shallowRef, useSlots, watch } from 'vue'
import { treeItems } from '../../agent/items.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { changeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useListKeyboardController } from '../../composables/_internal/use-list-keyboard-controller.js'
import { useListNavigation } from '../../composables/_internal/use-list-navigation.js'
import { moveTreeNode, useTreeDrag, useTreeModel } from '../../composables/_internal/use-tree.js'
import { useVirtualList } from '../../composables/use-virtual-list.js'
import { provideTreeContext } from '../../contexts/tree.js'
import { getUniqueId } from '../../utils/helper.js'
import { isNumber } from '../../utils/is.js'
import PClientTeleport from '../_internal/client-teleport.vue'
import PTreeNode from '../_internal/tree-node.vue'
import PInputSearch from '../input-search/index.vue'
import PLoadingMask from '../loading-mask/index.vue'

defineOptions({ name: 'PTree', inheritAttrs: false })

const props = withDefaults(defineProps<TreeProps>(), {
  data: () => [],
  showSwitcher: true,
  showCheckbox: true,
  itemSize: 32,
  overScan: 4,
  indent: 16,
  searchPlaceholder: 'Search...',
  defaultSearchValue: '',
  errorMessage: 'Request failed. Click to reload',
})

const emits = defineEmits<TreeEmits>()

const uid = getUniqueId()
const MAX_TRANSITION_ROWS = 150
const MAX_TRANSITION_DELTA = 24
const KEYMAP: ListKeyboardMap = {
  ArrowDown: 'next',
  ArrowUp: 'previous',
  ArrowRight: 'enter-child',
  ArrowLeft: 'leave-parent',
  End: 'last',
  Enter: 'activate',
  Home: 'first',
  ' ': 'activate',
}

const containerRef = shallowRef<HTMLElement>()
const dragPreviewRef = shallowRef<HTMLElement>()
const internalSearchValue = shallowRef(props.defaultSearchValue ?? '')
const focused = shallowRef(false)
const focusVisible = shallowRef(false)
const transitionSuppressed = shallowRef(false)
const nodeSlots = shallowRef<
  Record<'switcher' | 'icon' | 'content' | 'suffix', ReturnType<typeof useSlots>[string]>
>({
  switcher: undefined,
  icon: undefined,
  content: undefined,
  suffix: undefined,
})

const searchValue = computed(() => props.searchValue ?? internalSearchValue.value)
const highlightQuery = computed(() => (props.highlightMatch ? searchValue.value.trim() : ''))
const searching = computed(() => searchValue.value.trim().length > 0)
const dragEnabled = computed(() => props.draggable && !props.disabled && !searching.value)
const rowsTransitionEnabled = computed(
  () => !(props.virtual || searchValue.value || transitionSuppressed.value),
)
const containerStyle = computed(() => {
  if (props.scrollTarget || props.height == null) {
    return undefined
  }
  return { height: isNumber(props.height) ? `${props.height}px` : props.height }
})
// Without an outside scroll target, the virtualizer listens to this element's own scrolling.
const selfScroll = computed(() => props.virtual && !props.scrollTarget && props.height != null)
const contentStyle = computed(() =>
  props.virtual ? { height: `${totalSize.value}px` } : undefined,
)
const renderEntries = computed(() => {
  if (props.virtual) {
    return virtualItems.value.flatMap((item) => {
      const row = rows.value[item.index]
      return row ? [{ row, id: `${uid}-${row.idIndex}`, start: item.start }] : []
    })
  }
  return rows.value.map((row) => ({ row, id: `${uid}-${row.idIndex}`, start: undefined }))
})
const activeDescendant = computed(() => {
  const row = rows.value[activeIndex.value]
  return row ? `${uid}-${row.idIndex}` : undefined
})
const dragNode = computed(() =>
  dragValue.value === undefined ? undefined : index.value.byValue.get(dragValue.value)?.node,
)

const slots = useSlots()
nodeSlots.value = readNodeSlots()

const {
  fields,
  treeData,
  index,
  rows,
  rowByKey,
  expandedKeys,
  setExpanded,
  toggleNode,
  expandAll,
  collapseAll,
  checked,
  indeterminate,
  toggle,
  extend,
  isSelectable,
  loadingKeys,
  searchPending,
  searchError,
  retrySearch,
  getCheckedKeys,
  canDrop,
} = useTreeModel({
  props,
  searchValue,
  searching,
  onUpdateExpandedKeys: (keys) => emits('update:expanded-keys', keys),
  onExpand: (detail) => emits('expand', detail),
  onCollapse: (detail) => emits('collapse', detail),
})

const { totalSize, virtualItems, scrollToIndex } = useVirtualList(containerRef, {
  dataKey: 'key',
  get enabled() {
    return props.virtual
  },
  get items() {
    return rows.value
  },
  get itemSize() {
    return props.itemSize
  },
  get overScan() {
    return props.overScan
  },
  get scrollElement() {
    return props.scrollTarget ?? null
  },
})

const { activeIndex, dispatch, setActiveIndex } = useListNavigation({
  count: () => rows.value.length,
  isDisabled: (at) => props.disabled || rows.value[at].node[fields.value.disabled] === true,
  onActivateItem: (at) => rows.value[at] && onCheck(rows.value[at]),
  onRight: (at) => {
    const row = rows.value[at]
    if (!row?.hasChildren) {
      return
    }
    if (!row.expanded) {
      if (!searching.value) {
        setExpanded(row.key, true)
      }
    } else if (at + 1 < rows.value.length) {
      setActiveIndex(at + 1)
      scrollRowIntoView(at + 1)
    }
  },
  onLeft: () => {
    const row = rows.value[activeIndex.value]
    if (!row) {
      return
    }
    if (!searching.value && row.hasChildren && row.expanded) {
      setExpanded(row.key, false)
      return
    }
    const parentIndex =
      row.parentValue === undefined ? undefined : rowByKey.value.get(row.parentValue)?.index
    if (parentIndex !== undefined) {
      setActiveIndex(parentIndex)
      scrollRowIntoView(parentIndex)
    }
  },
  scrollToIndex: scrollRowIntoView,
})

const { onKeydown } = useListKeyboardController({
  keymap: KEYMAP,
  enabled: () => !props.disabled && !props.loading,
  onCommand: (command) => {
    focusVisible.value = true
    return dispatch(command)
  },
})

const {
  value: dragValue,
  target: dropTarget,
  x: dragX,
  y: dragY,
  onPointerDown: onDragPointerDown,
  didDrag,
} = useTreeDrag({
  container: containerRef,
  rows: () => rows.value,
  enabled: () => dragEnabled.value,
  dropInsideLeaf: () => props.dropInsideLeaf,
  canDrop,
  onExpand: (value) => rowByKey.value.get(value)?.hasChildren && setExpanded(value, true),
  onCommit: (value: ComponentValue, target: TreeDropTarget) => {
    const result = moveTreeNode(treeData.value, fields.value, value, target)
    if (!result) {
      return
    }
    emits('update:data', result.data)
    emits('move', result.detail)
    if (target.position === 'inside') {
      setExpanded(target.targetValue, true)
    }
  },
})

useAgentNode({
  name: 'tree',
  items: () => treeItems(props.data, { selected: props.modelValue, expanded: expandedKeys.value }),
  el: () => containerRef.value,
  state: () => ({ value: props.modelValue ?? [], expanded: expandedKeys.value.length }),
  error: () => searchError.value,
  actions: {
    expandKey: (value) => setExpanded(value, true),
    collapseKey: (value) => setExpanded(value, false),
    expandAll,
    collapseAll,
    setActiveKey,
    scrollToKey,
    focus: () => containerRef.value?.focus(),
  },
})

function readNodeSlots(): Record<
  'switcher' | 'icon' | 'content' | 'suffix',
  ReturnType<typeof useSlots>[string]
> {
  return {
    switcher: slots['node-switcher'],
    icon: slots['node-icon'],
    content: slots['node-content'],
    suffix: slots['node-suffix'],
  }
}

function onFocus(): void {
  focused.value = true
  focusVisible.value = containerRef.value?.matches(':focus-visible') ?? false
}

function onBlur(): void {
  focused.value = false
  focusVisible.value = false
}

function onCheck(row: TreeFlatNode, event?: MouseEvent): void {
  if (props.disabled || !isSelectable(row.key)) {
    return
  }
  const next = event?.shiftKey ? extend(row.key) : toggle(row.key)
  let checkedValues: ComponentValue[] = []
  if (Array.isArray(next.value)) {
    checkedValues = next.value
  } else if (next.value != null) {
    checkedValues = [next.value]
  }

  emits('update:model-value', next.value)
  emits(
    'change',
    {
      value: row.key,
      node: row.node,
      checked: checkedValues.includes(row.key),
      checkedValues,
      halfCheckedValues: next.halfCheckedValues,
    },
    changeDetailsFor({ reason: 'item-press' }),
  )
}

function scrollRowIntoView(at: number): void {
  if (props.virtual) {
    scrollToIndex(at, { align: 'auto', behavior: 'instant' })
    return
  }
  const target = rows.value[at]
  if (target) {
    containerRef.value
      ?.querySelector(`[id="${uid}-${target.idIndex}"]`)
      ?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }
}

function onRowClick(value: ComponentValue, event: MouseEvent): void {
  const row = didDrag() ? undefined : rowByKey.value.get(value)
  if (!row) {
    return
  }
  emits('node-click', { value, node: row.node }, event)

  if (props.expandOnly && !event.shiftKey) {
    if (row.hasChildren) {
      toggleNode(row)
    }
    if (props.multiple || row.hasChildren) {
      return
    }
  }
  onCheck(row, event)
}

function scrollToKey(value: ComponentValue): void {
  const at = rowByKey.value.get(value)?.index
  if (at !== undefined) {
    scrollRowIntoView(at)
  }
}

function setActiveKey(value: ComponentValue): void {
  const at = rowByKey.value.get(value)?.index
  if (at !== undefined) {
    setActiveIndex(at)
    scrollRowIntoView(at)
  }
}

provideTreeContext({
  props,
  fields,
  searching,
  highlightQuery,
  dragEnabled,
  slots: nodeSlots,
  onRowClick,
  onRowContextMenu: (value, event) => {
    const row = rowByKey.value.get(value)
    if (row) {
      emits('node-contextmenu', { value, node: row.node }, event)
    }
  },
  onDragPointerDown,
  onCheck: (value, event) => {
    const row = didDrag() ? undefined : rowByKey.value.get(value)
    if (row) {
      onCheck(row, event)
    }
  },
  onToggle: (value) => {
    const row = didDrag() ? undefined : rowByKey.value.get(value)
    if (row) {
      toggleNode(row)
    }
  },
})

watch(
  rows,
  (next, prev) => {
    if (props.virtual || searchValue.value) {
      transitionSuppressed.value = false
      return
    }
    transitionSuppressed.value =
      Math.abs(next.length - prev.length) > MAX_TRANSITION_DELTA ||
      Math.max(next.length, prev.length) > MAX_TRANSITION_ROWS
  },
  { flush: 'pre' },
)

// Direct DOM write keeps `pointermove` out of PTree's render effect.
watch([dragPreviewRef, dragX, dragY], ([el, x, y]) => {
  if (el) {
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`
  }
})

onBeforeUpdate(() => {
  const prev = nodeSlots.value
  const next = readNodeSlots()
  if (
    prev.switcher !== next.switcher ||
    prev.icon !== next.icon ||
    prev.content !== next.content ||
    prev.suffix !== next.suffix
  ) {
    nodeSlots.value = next
  }
})

defineExpose({
  focus: () => containerRef.value?.focus(),
  scrollToKey,
  setActiveKey,
  expandKey: (value: ComponentValue) => setExpanded(value, true),
  collapseKey: (value: ComponentValue) => setExpanded(value, false),
  expandAll,
  collapseAll,
  getCheckedKeys,
  getVisibleKeys: () => rows.value.map((row) => row.key),
  getData: (value: ComponentValue) => index.value.byValue.get(value)?.node,
  activeIndex,
})
</script>

<template>
  <div data-tree class="pxd-tree-root w-full max-w-full">
    <div v-if="filterable" data-tree-search class="pxd-tree--search mbe-1">
      <slot name="search">
        <PInputSearch
          clearable
          :model-value="searchValue"
          :placeholder="searchPlaceholder"
          :loading="loading || searchPending"
          @update:model-value="
            !loading && ((internalSearchValue = $event), emits('update:search-value', $event))
          "
        />
      </slot>
    </div>

    <div
      ref="containerRef"
      role="tree"
      tabindex="0"
      class="pxd-tree m-0 relative w-full max-w-full rounded-inherit outline-none"
      :class="{
        'min-h-22': loading && !rows.length,
        'overflow-y-auto overscroll-y-contain': selfScroll,
      }"
      :style="containerStyle"
      :aria-busy="loading"
      :aria-multiselectable="multiple || undefined"
      :aria-activedescendant="focused ? activeDescendant : undefined"
      v-bind="$attrs"
      @keydown="onKeydown"
      @focus="onFocus"
      @blur="onBlur"
    >
      <TransitionGroup
        tag="div"
        name="pxd-tree-transition"
        :css="rowsTransitionEnabled"
        class="pxd-tree--content w-full"
        :class="{ relative: virtual }"
        :style="contentStyle"
      >
        <div
          v-for="{ row, id, start } in renderEntries"
          :key="row.key"
          :data-checked="checked.has(row.key)"
          class="pxd-tree--row grid w-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]"
          :class="{ 'left-0 top-0 absolute': virtual }"
          :data-virtual="virtual || undefined"
          :style="
            virtual ? { transform: `translateY(${start}px)`, height: `${itemSize}px` } : undefined
          "
        >
          <PTreeNode
            :id="id"
            :node="row.node"
            :value="row.key"
            :depth="row.depth"
            :pos-in-set="row.posInSet"
            :set-size="row.setSize"
            :has-children="row.hasChildren"
            :expanded="row.expanded"
            :loading="loadingKeys.has(row.key)"
            :checked="checked.has(row.key)"
            :indeterminate="indeterminate.has(row.key)"
            :active="focused && activeIndex === row.index"
            :focus-visible="focused && activeIndex === row.index && focusVisible"
            :selectable="isSelectable(row.key)"
            :dragging="row.key === dragValue"
            :drop-position="dropTarget?.targetValue === row.key ? dropTarget.position : undefined"
          />
        </div>
      </TransitionGroup>

      <PLoadingMask v-if="loading" />
      <div
        v-else-if="searchError"
        role="alert"
        class="pxd-tree--error py-8.5 text-sm cursor-pointer text-center text-foreground-secondary hover:text-foreground motion-safe:transition-colors"
        @click="(retrySearch(), emits('retry'))"
      >
        <slot name="error-message">{{ errorMessage }}</slot>
      </div>
      <div
        v-else-if="!rows.length"
        class="pxd-tree--empty py-8.5 text-sm text-center text-foreground-secondary"
      >
        <slot name="empty" />
      </div>
    </div>

    <PClientTeleport to="body">
      <div
        v-if="dragValue !== undefined"
        ref="dragPreviewRef"
        aria-hidden="true"
        class="pxd-tree--drag-preview left-0 top-0 px-2 py-1 text-sm shadow-lg pointer-events-none fixed z-50 rounded-md border border-gray-300 bg-background-100 text-foreground"
      >
        <slot name="node-drag-preview" :node="dragNode">{{ dragNode?.[fields.label] }}</slot>
      </div>
    </PClientTeleport>
  </div>
</template>

<style lang="postcss">
.pxd-tree--row[data-virtual] > .pxd-tree--node {
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.pxd-tree--row[data-checked='true'] {
  & + & > .pxd-tree--node {
    border-top-left-radius: 0;
    border-top-right-radius: 0;
  }

  &:has(+ &) > .pxd-tree--node {
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }
}

@media (hover: hover) {
  .pxd-tree--row[data-checked='true']:has(+ .pxd-tree--row:hover) > .pxd-tree--node,
  .pxd-tree--row:hover:has(+ .pxd-tree--row[data-checked='true']) > .pxd-tree--node {
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }

  .pxd-tree--row[data-checked='true'] + .pxd-tree--row:hover > .pxd-tree--node,
  .pxd-tree--row:hover + .pxd-tree--row[data-checked='true'] > .pxd-tree--node {
    border-top-left-radius: 0;
    border-top-right-radius: 0;
  }
}

.pxd-tree-transition-enter-active,
.pxd-tree-transition-leave-active {
  overflow: hidden;
  transition-property: grid-template-rows, opacity;
  transition-duration: var(--default-transition-duration);
  transition-timing-function: var(--default-transition-timing-function);
}

.pxd-tree-transition-leave-active {
  pointer-events: none;
}

.pxd-tree-transition-enter-from,
.pxd-tree-transition-leave-to {
  grid-template-rows: minmax(0, 0fr);
  opacity: 0;
}
</style>
