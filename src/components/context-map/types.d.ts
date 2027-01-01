import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentText, ComponentValue } from '../../types/shared/props'
import type { Component } from 'vue'

export type ContextMapBlockKind =
  | 'system'
  | 'tools'
  | 'memory'
  | 'file'
  | 'chat'
  | 'result'
  | 'summary'

export type ContextMapFate = 'kept' | 'summarized' | 'dropped'

export type ContextMapView = 'before' | 'after'

export type ContextMapFillLevel = 'normal' | 'high' | 'full'

export interface ContextMapBlock {
  id: ComponentValue
  label: ComponentText
  kind: ContextMapBlockKind
  tokens: number
  detail?: ComponentText
  icon?: string | Component
  [key: string]: any
}

export type ContextMapData = readonly ContextMapBlock[]

export interface ContextMapCompaction {
  before: ContextMapData
  summarized?: readonly ComponentValue[]
  dropped?: readonly ComponentValue[]
  summary?: ComponentValue
}

export interface ContextMapCompactionStats {
  beforeTokens: number
  afterTokens: number
  keptCount: number
  keptTokens: number
  summarizedCount: number
  summarizedBeforeTokens: number
  summarizedAfterTokens: number
  droppedCount: number
  droppedTokens: number
  summaryId: ComponentValue | null
}

export interface ContextMapTileRect {
  x: number
  y: number
  width: number
  height: number
  xPct: number
  yPct: number
  wPct: number
  hPct: number
}

export interface ContextMapTileScope {
  block: ContextMapBlock
  rect: ContextMapTileRect
  selected: boolean
  fate: ContextMapFate | null
  percentage: number
}

export interface ContextMapDetailScope {
  block: ContextMapBlock
  pinned: boolean
  fate: ContextMapFate | null
  percentage: number
  compactionStats: ContextMapCompactionStats | null
}

export interface ContextMapFooterScope {
  compaction: ContextMapCompaction | null
  view: ContextMapView
  stats: ContextMapCompactionStats | null
}

export type ContextMapModelValue = ComponentValue | null

export type ContextMapChangeReason = Extract<
  ChangeReason,
  'item-press' | 'escape-key' | 'outside-press' | 'api' | 'sync'
>

export type ContextMapViewChangeReason = Extract<ChangeReason, 'item-press' | 'api'>

export interface ContextMapProps {
  data?: ContextMapData
  limit?: number
  heading?: ComponentText
  compaction?: ContextMapCompaction | null
  view?: ContextMapView
  defaultView?: ContextMapView
  status?: ComponentText
  modelValue?: ContextMapModelValue
  defaultValue?: ContextMapModelValue
  dimension?: number | string
  animated?: boolean
  emptyText?: ComponentText
  tokenFormat?: (tokens: number) => string
}

export interface ContextMapEmits {
  'update:model-value': [value: ContextMapModelValue]
  change: [value: ContextMapModelValue, details: ChangeDetails<ContextMapChangeReason>]
  select: [block: ContextMapBlock | null, event: Event]
  'update:view': [view: ContextMapView]
  'view-change': [view: ContextMapView, details: ChangeDetails<ContextMapViewChangeReason>]
}
