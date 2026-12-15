import type { FormLabelPosition, FormPath, StandardSchema } from '../../types/shared/form'
import type { ComponentClass } from '../../types/shared/props'
import type { Component, VNodeChild } from 'vue'

export interface FormItemProps {
  name?: FormPath
  label?: string
  labelClass?: ComponentClass
  description?: string
  required?: boolean
  errorMessage?: string | null
  errorPattern?: RegExp
  rules?: StandardSchema
  for?: string
  labelWidth?: string
  labelPosition?: FormLabelPosition
  showMessage?: boolean
  component?: Component | string
  componentProps?: Record<string, unknown>
  componentSlots?: Record<string, (props?: Record<string, unknown>) => VNodeChild>
}
