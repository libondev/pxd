import type {
  VirtualListScrollSource,
  VirtualListScrollToOptions,
} from '../../composables/use-virtual-list'

export interface AnchorItem {
  /** `id` of the heading element this entry scrolls to. */
  id: string
  /** Text rendered for the entry. */
  label: string
  /** Heading level (1-6), drives the indent. */
  level: number
}

export interface AnchorProps {
  /** Outline entries as data, for lists that do not keep every entry in the DOM; overrides `selector`. */
  data?: AnchorItem[] | null
  /** Headings that make up the outline, as a CSS selector. */
  selector?: string
  /** Scrollable container holding the headings; leave empty to read the document. */
  scrollTarget?: HTMLElement | null
  /** Position and scroll source for a data-driven outline; without it the outline renders without tracking. */
  source?: VirtualListScrollSource | null
  itemClass?: string
  /** Pixels kept above the heading when scrolling to it, and the spy probe line. */
  offset?: number
  /** Scroll animation when an entry is activated; `auto` follows the system motion preference. */
  scrollBehavior?: ScrollBehavior
  /** Scroll the active entry back into view when it leaves the list. */
  scrollActiveIntoView?: boolean
}

export interface AnchorEmits {
  /** Emitted when the user activates an entry. */
  'item-click': [item: AnchorItem, event: MouseEvent]
  /** Emitted when the active heading changes. */
  'active-change': [item: AnchorItem | null]
}
