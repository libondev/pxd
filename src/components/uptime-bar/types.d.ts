import type { ComponentText } from '../../types/shared/props'

export type UptimeBarStatus = 'up' | 'degraded' | 'down' | 'unknown'

export interface UptimeBarDay {
  date?: string
  status?: UptimeBarStatus
  uptime?: number
  note?: string
}

export type UptimeBarData = UptimeBarDay[]

export interface UptimeBarProps {
  data: UptimeBarData
  label?: ComponentText
  showUptime?: boolean
  maxCount?: number
  minBarWidth?: number
  dimension?: number | string
}

export interface UptimeBarEmits {
  'day-click': [day: UptimeBarDay, index: number]
}
