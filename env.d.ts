/// <reference types="vite-plus/test" />

declare module '*.vue' {
  const component: new (...args: any[]) => {
    $props: Record<string, any>
    [key: string]: any
  }
  export default component
}

declare module '*.md' {
  import type { ComponentOptions } from 'vue'

  const Component: ComponentOptions
  export default Component
}
