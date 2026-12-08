export interface AvatarGroupItem {
  src?: string
  alt?: string
  loading?: boolean
}

export interface AvatarGroupProps {
  maxCount?: number
  dimension?: number | string
  data?: AvatarGroupItem[]
}
