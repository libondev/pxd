# useMotionReduced

Tracks whether reduced motion is active, either through the `prefers-reduced-motion` system preference or a `--duration: 0` opt-out on `:root`. `PConfigProvider` mirrors the effective value to the `data-motion-reduced` boolean attribute on `<html>`, so styles can target `html[data-motion-reduced]`.

## Exports

```ts
function useMotionReduced(): Readonly<Ref<boolean>>
```
