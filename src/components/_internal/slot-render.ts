import type { PropType, VNode } from 'vue'
import { defineComponent } from 'vue'

/**
 * Renders a caller's slot content on a component's behalf, from a plain prop.
 *
 * A slot function handed to a `v-for` child as slot content compiles with `DYNAMIC_SLOTS`,
 * and Vue then re-renders that child whatever its props say. Passing the function as a prop
 * keeps the child slot-free and the function's identity stable, so unchanged children are
 * skipped — but the function cannot be called from a template (`{{ slot() }}` runs a vnode
 * array through `toDisplayString`) and cannot be used as `:is` without becoming a function
 * component. This component sits in the vnode tree to render it as a real one, which also
 * keeps KeepAlive able to cache what it renders.
 */
export const PSlotRender = defineComponent({
  name: 'PSlotRender',
  inheritAttrs: false,
  props: {
    render: {
      type: Function as PropType<() => VNode[] | undefined>,
      default: undefined,
    },
  },
  setup(props) {
    return () => props.render?.()
  },
})
