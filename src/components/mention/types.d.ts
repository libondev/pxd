import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentClass, ComponentSize, ComponentText } from '../../types/shared/props'
import type { ListFilterMethodFn, ListOptionSelected, ListOptions } from '../list/types'

export type MentionChangeReason = Extract<ChangeReason, 'typed'>

/** Custom metadata of a chip, stored as `data-*` attributes. Keys are lowercase attribute names. */
export type MentionData = Record<string, string>

export type MentionRemoteFilterFn = (
  query: string,
  trigger: string,
) => ListOptions | Promise<ListOptions>

export type MentionOptionsResolver = (trigger: string) => ListOptions | Promise<ListOptions>

export interface MentionProps {
  modelValue?: string
  options?: ListOptions | MentionOptionsResolver
  triggers?: string[]
  size?: ComponentSize
  virtual?: boolean
  filterMethod?: ListFilterMethodFn
  remoteFilter?: MentionRemoteFilterFn
  filterDebounce?: boolean
  inlineQuery?: boolean
  placeholder?: string
  searchPlaceholder?: string
  disabled?: boolean
  closeOnPressEscape?: boolean
  submitOnEnter?: boolean
  rows?: number
  autoGrow?: boolean
  maxRows?: number
  editorClass?: ComponentClass
  editorAttrs?: Record<string, unknown>
  contentClass?: ComponentClass
  wrapperClass?: ComponentClass
  emptyText?: ComponentText
  beforeInsert?: (payload: MentionSelectPayload) => boolean | void
}

/** The selected option, which carries the metadata the chip stores. */
export interface MentionOptionSelected extends ListOptionSelected {
  data?: MentionData
}

export interface MentionClickPayload {
  key: string
  label: string
  trigger: string
  data?: MentionData
  event: MouseEvent
}

export interface MentionRemovePayload {
  key: string
  label: string
  trigger: string
  data?: MentionData
  /** The value before the chip was removed, ready to be written back. */
  html: string
}

export interface MentionTokenMention {
  key: string
  label: string
  trigger: string
  data?: MentionData
}

export type MentionHtmlToken =
  | { type: 'text'; text: string }
  | (MentionTokenMention & { type: 'mention' })

export interface MentionHtmlToTextOptions {
  chipText?: (mention: MentionTokenMention) => string
}

export interface MentionSelectPayload {
  key: string
  label: string
  trigger: string
  data?: MentionData
  item: MentionOptionSelected
}

export interface MentionEmits {
  change: [string, details: ChangeDetails<MentionChangeReason>]
  submit: [string]
  select: [MentionSelectPayload]
  'mention-click': [MentionClickPayload]
  'mention-remove': [MentionRemovePayload]
  'update:model-value': [string]
}
