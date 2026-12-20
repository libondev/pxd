import type { ComponentText } from '../../types/shared/props'

export type SourcesVariant = 'default' | 'simple'

export interface SourceItem {
  title: ComponentText
  url: string
}

export type SourcesData = readonly SourceItem[]

export interface SourcesProps {
  data: SourcesData
  variant?: SourcesVariant
  expand?: boolean
}
