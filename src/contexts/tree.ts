import type { TreeProps } from '../components/tree/types'
import type { ResolvedTreeFieldNames } from '../composables/_internal/use-tree'
import type { ComponentValue } from '../types/shared/props'
import type { ComputedRef, ShallowRef, Slot } from 'vue'
import { createContext } from '../utils/_internal/context.js'

export interface TreeContext {
  props: Readonly<
    Required<
      Pick<
        TreeProps,
        'multiple' | 'disabled' | 'showSwitcher' | 'showCheckbox' | 'indent' | 'virtual'
      >
    > &
      Pick<TreeProps, 'itemClass'>
  >
  fields: ComputedRef<ResolvedTreeFieldNames>
  searching: ComputedRef<boolean>
  highlightQuery: ComputedRef<string>
  dragEnabled: ComputedRef<boolean>
  slots: ShallowRef<Record<'switcher' | 'icon' | 'content' | 'suffix', Slot | undefined>>
  onRowClick: (value: ComponentValue, event: MouseEvent) => void
  onRowContextMenu: (value: ComponentValue, event: MouseEvent) => void
  onDragPointerDown: (value: ComponentValue, event: PointerEvent) => void
  onCheck: (value: ComponentValue, event?: MouseEvent) => void
  onToggle: (value: ComponentValue) => void
}

export const [provideTreeContext, useTreeContext] = createContext<TreeContext>('Tree')
