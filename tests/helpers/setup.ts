import { vi } from 'vite-plus/test'
import { createApp, defineComponent, effectScope, h } from 'vue'

type InstanceType<V> = V extends { new (...arg: any[]): infer X } ? X : never
type VM<V> = InstanceType<V> & { unmount: () => void }

export function runWithScope<T>(fn: () => T): { result: T; stop: () => void } {
  const scope = effectScope()
  const result = scope.run(fn)!
  return { result, stop: () => scope.stop() }
}

export function useSetupWrapper<TResult>(setup: () => TResult): TResult & { unmount: () => void } {
  let result!: TResult

  const Wrapper = defineComponent({
    setup() {
      result = setup()
      return () => h('div')
    },
  })

  const mounted = mount(Wrapper)

  return {
    ...result,
    unmount: mounted.unmount,
  } as TResult & { unmount: () => void }
}

// Export mount function for reuse in other helpers
export function mount<V>(Comp: V) {
  const el = document.createElement('div')
  const app = createApp(Comp as any)
  const unmount = () => app.unmount()
  const comp = app.mount(el) as any as VM<V>
  comp.unmount = unmount
  return comp
}

// Export types for reuse
export type { InstanceType, VM }

/** happy-dom delivers neither observer callback; the recorded callback is fired by hand. */
function installObserverMock(name: 'ResizeObserver' | 'MutationObserver') {
  type Callback = (entries: unknown[], observer: unknown) => void
  type TargetOptions = { box?: ResizeObserverBoxOptions }

  const instances: { callback: Callback; targets: Map<Element, TargetOptions | undefined> }[] = []

  vi.stubGlobal(
    name,
    class MockObserver {
      targets = new Map<Element, TargetOptions | undefined>()
      callback: Callback

      constructor(callback: Callback) {
        this.callback = callback
        instances.push(this)
      }

      observe(el: Element, options?: TargetOptions) {
        this.targets.set(el, options)
      }

      unobserve(el: Element) {
        this.targets.delete(el)
      }

      disconnect() {
        this.targets.clear()
      }
    },
  )

  function fire(matches: (options: TargetOptions | undefined) => boolean) {
    for (const { callback, targets } of instances) {
      const entries = Array.from(targets).filter(([, options]) => matches(options))

      if (!entries.length) {
        continue
      }

      callback(
        entries.map(([target]) => ({ target })),
        {},
      )
    }
  }

  return {
    get count() {
      return instances.length
    },
    observed() {
      return Array.from(instances).flatMap(({ targets }) => Array.from(targets.keys()))
    },
    fireAll() {
      fire(() => true)
    },
    fireBox(box: ResizeObserverBoxOptions) {
      fire((options) => options?.box === box)
    },
  }
}

export function installResizeObserverMock() {
  return installObserverMock('ResizeObserver')
}

export function installMutationObserverMock() {
  return installObserverMock('MutationObserver')
}
