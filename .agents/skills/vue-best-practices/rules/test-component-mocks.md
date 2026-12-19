---
title: Keep Component Mocks and Prop Assertions Type-Safe
impact: HIGH
impactDescription: prevents test-run failures from incomplete component mocks and oxlint prop-key errors
type: capability
tags: vitest, vue-test-utils, mocks, defineExpose, wrapper-props, oxlint
---

# Keep Component Mocks and Prop Assertions Type-Safe

## Mirror exposed methods in child component mocks

When a component mock replaces a child with `defineExpose`, the mock must expose every field or method the parent calls.

**Symptom**: every test case passes, but the test command exits non-zero with an unhandled rejection such as `listRef.value?.focus is not a function` or `setFirstAsActive is not a function`, pointing at parent watchers/actions.

**Fix**: expose stubs in the mock's `setup(_, { expose })`:

```ts
setup(_, { expose }) {
  expose({
    focus: vi.fn(),
    setFirstAsActive: vi.fn(),
  })
  return () => h('div')
}
```

Add every method the real child exposes (including imperative methods the parent calls on refs), not only the props or events the current test reads.

## Use whole-props assertions when keyed access is untyped

**Symptom**: `pnpm check:type` passes, but `vp lint` / the pre-commit `vp check --fix` hook reports `TS2345: Argument of type '...' is not assignable to parameter of type 'never'` on `wrapper.props('modelValue')` or `wrapper.setProps(...)` in a test file.

**Fix**: assert the props object shape instead of a keyed generic lookup:

```ts
expect(wrapper.props()).toMatchObject({ modelValue: '1' })
```

Run `pnpm exec vp lint <test-file>` before committing; `pnpm check:type` alone does not catch this type-aware lint error.
