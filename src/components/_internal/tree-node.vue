<script lang="ts" setup>
import type { ComponentValue } from '../../types/shared/props'
import type { TreeDropPosition, TreeHighlightPart, TreeNode } from '../tree/types'
import type { Slot, VNodeChild } from 'vue'
import IconCheck from '@tabler/icons-vue/icons/IconCheck'
import IconChevronRight from '@tabler/icons-vue/icons/IconChevronRight'
import IconLoader from '@tabler/icons-vue/icons/IconLoader'
import IconMinus from '@tabler/icons-vue/icons/IconMinus'
import { computed } from 'vue'
import { useTreeContext } from '../../contexts/tree.js'

defineOptions({ name: 'PTreeNode', inheritAttrs: false })

const props = defineProps<{
  id: string
  node: TreeNode
  value: ComponentValue
  depth: number
  posInSet: number
  setSize: number
  hasChildren: boolean
  expanded: boolean
  loading: boolean
  checked: boolean
  indeterminate: boolean
  active: boolean
  focusVisible: boolean
  selectable: boolean
  dragging: boolean
  dropPosition?: TreeDropPosition
}>()

const label = computed(() => props.node[ctx.fields.value.label])
const disabled = computed(
  () => ctx.props.disabled || props.node[ctx.fields.value.disabled] === true,
)
const unavailable = computed(() => disabled.value || !props.selectable)
const ariaChecked = computed(() => {
  if (!ctx.props.multiple) {
    return undefined
  }
  return props.indeterminate ? 'mixed' : props.checked
})

const checkboxClass = computed(() => {
  if (props.checked) {
    return unavailable.value ? 'border-gray-500 bg-gray-500' : 'border-primary bg-primary'
  }
  return unavailable.value
    ? 'border-gray-500 bg-gray-100 cursor-not-allowed'
    : 'border-gray-alpha-400 bg-background-100'
})

// Content-visibility lives on the node, not the row wrapper: paint containment there would clip
// the node's focus ring.
const nodeStyle = computed(() => {
  const indent = `${Math.max(props.depth * ctx.props.indent, 8)}px`
  return {
    paddingInlineStart: indent,
    '--node-indent': indent,
    ...(ctx.props.virtual ? {} : { containIntrinsicSize: 'auto 2rem' }),
  }
})

const parts = computed<TreeHighlightPart[] | undefined>(() => {
  const query = ctx.highlightQuery.value
  if (!query) {
    return undefined
  }
  const text = String(label.value ?? '')
  const at = text.toLowerCase().indexOf(query.toLowerCase())
  if (at === -1) {
    return undefined
  }
  return [
    { text: text.slice(0, at), matched: false },
    { text: text.slice(at, at + query.length), matched: true },
    { text: text.slice(at + query.length), matched: false },
  ].filter((part) => part.text)
})

const ctx = useTreeContext()!

function RenderSlot(props: { slot: Slot; scope: Record<string, unknown> }): VNodeChild {
  return props.slot(props.scope)
}

function onPointerdown(event: PointerEvent): void {
  if (ctx.dragEnabled.value) {
    ctx.onDragPointerDown(props.value, event)
  }
}

/** A disabled arrow is a glyph only: the press falls through to the row instead of toggling. */
function onSwitcherClick(event: MouseEvent): void {
  if (ctx.searching.value) {
    return
  }
  event.stopPropagation()
  ctx.onToggle(props.value)
}
</script>

<template>
  <div
    data-tree-node
    data-tree-item
    role="treeitem"
    :id="id"
    :data-key="value"
    :data-checked="checked"
    :data-active="active"
    :data-indeterminate="indeterminate"
    :data-disabled="disabled"
    :data-dragging="dragging"
    :data-drop="dropPosition"
    :aria-level="depth + 1"
    :aria-expanded="hasChildren ? expanded : undefined"
    :aria-busy="loading || undefined"
    :aria-selected="ctx.props.multiple ? undefined : checked"
    :aria-checked="ariaChecked"
    :aria-setsize="setSize"
    :aria-posinset="posInSet"
    :aria-disabled="disabled || undefined"
    :style="nodeStyle"
    class="pxd-tree--node group/row min-h-8 py-1 pe-2 gap-1 text-sm relative flex w-full max-w-full cursor-pointer items-center rounded-md text-foreground outline-none select-none hover:bg-gray-alpha-100 motion-safe:transition-[border-radius,background-color]"
    :class="[
      ctx.props.itemClass,
      {
        'content-visibility-auto': !ctx.props.virtual,
        'bg-gray-alpha-200!': checked,
        'z-1 ring-1 ring-primary': active && focusVisible,
        'data-[disabled=true]:cursor-not-allowed data-[disabled=true]:text-gray-500': disabled,
        'opacity-40': dragging,
        'bg-gray-300 ring-1 ring-primary': dropPosition === 'inside',
        'before:end-0 before:absolute before:start-(--node-indent) before:border-t-2 before:bg-primary':
          dropPosition === 'before' || dropPosition === 'after',
        'before:-top-px': dropPosition === 'before',
        'before:bottom-0': dropPosition === 'after',
      },
    ]"
    v-bind="$attrs"
    @click="ctx.onRowClick(value, $event)"
    @contextmenu="ctx.onRowContextMenu(value, $event)"
    @pointerdown="onPointerdown"
    @dragstart.prevent
  >
    <span
      v-if="ctx.props.showSwitcher && hasChildren"
      data-tree-switcher
      tabindex="-1"
      class="pxd-tree--switcher size-4 relative inline-flex shrink-0 items-center justify-center rounded-sm motion-safe:after:transition-colors"
      :class="{ 'cursor-default': ctx.searching.value }"
      :data-disabled="ctx.searching.value"
      @click="onSwitcherClick"
    >
      <RenderSlot
        v-if="ctx.slots.value.switcher"
        :slot="ctx.slots.value.switcher"
        :scope="{ node, depth, loading, expanded }"
      />
      <IconLoader aria-hidden="true" v-else-if="loading" class="size-3 motion-safe:animate-spin" />
      <IconChevronRight
        aria-hidden="true"
        v-else
        class="size-3 motion-safe:transition-transform"
        :class="{ 'rotate-90': expanded }"
      />
    </span>
    <span
      v-else-if="ctx.props.showSwitcher"
      aria-hidden="true"
      class="pxd-tree--switcher size-4 shrink-0"
    />

    <span
      v-if="ctx.props.showCheckbox && ctx.props.multiple"
      aria-hidden="true"
      :data-selectable="selectable"
      class="pxd-tree--checkbox size-4 p-0.5 inline-flex shrink-0 items-center justify-center overflow-hidden rounded-sm border text-primary-foreground"
      :class="checkboxClass"
      @click.stop="ctx.onCheck(value, $event)"
    >
      <IconCheck aria-hidden="true" v-if="checked" class="size-3" />
      <IconMinus aria-hidden="true" v-else-if="indeterminate" class="size-3" />
      <span v-else class="size-3" />
    </span>

    <span
      v-if="ctx.slots.value.icon"
      aria-hidden="true"
      class="pxd-tree--icon size-4 inline-flex shrink-0 items-center justify-center"
    >
      <RenderSlot
        :slot="ctx.slots.value.icon"
        :scope="{ node, depth, loading, expanded, hasChildren }"
      />
    </span>

    <span class="pxd-tree--content min-w-0 flex-1 truncate">
      <RenderSlot
        v-if="ctx.slots.value.content"
        :slot="ctx.slots.value.content"
        :scope="{ node, depth, parts, loading, expanded, hasChildren }"
      />
      <template v-else-if="parts">
        <mark
          v-for="(part, partIndex) in parts"
          :key="partIndex"
          class="pxd-tree--match bg-transparent text-inherit"
          :class="{ 'bg-yellow-200 text-yellow-900': part.matched }"
          >{{ part.text }}</mark
        >
      </template>
      <template v-else>{{ label }}</template>
    </span>

    <RenderSlot
      v-if="ctx.slots.value.suffix"
      :slot="ctx.slots.value.suffix"
      :scope="{ node, depth, loading, expanded, hasChildren }"
    />
  </div>
</template>

<style lang="postcss">
.pxd-tree--switcher[data-disabled='false'] {
  &::after {
    content: '';
    width: 125%;
    height: 125%;
    position: absolute;
    left: 50%;
    top: 50%;
    border-radius: inherit;
    transform: translate(-50%, -50%);
  }
  &:hover::after {
    background-color: var(--color-gray-alpha-100);
  }
  &:active::after {
    background-color: var(--color-gray-alpha-200);
  }
}
</style>
