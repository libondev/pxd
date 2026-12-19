import type { ColorPreference, ColorScheme } from '../../composables/use-color-scheme'
import type { ChangeDetails, ChangeReason } from '../../types/shared/change'

export type ThemeSwitcherChangeReason = Extract<ChangeReason, 'trigger-press' | 'system' | 'sync'>

export interface ThemeSwitcherEmits {
  toggle: [ColorPreference]
  change: [scheme: ColorScheme, details: ChangeDetails<ThemeSwitcherChangeReason>]
}
