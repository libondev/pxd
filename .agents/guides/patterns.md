# Patterns

Reusable code patterns and examples discovered during development.

## Format

### {Pattern name}

- **Use case**: When to use this pattern
- **Example**: Code snippet

---

## Entries

<!-- Add new entries below this line -->

### Bisecting a monotonic list instead of caching offsets

- **Use case**: Locating a position in a list of elements whose layout offsets rise monotonically (document-order scroll targets) on a per-frame path, where a cached offset table could not be invalidated.
- **Example**: `useScrollspy` bisects `getBoundingClientRect().top` against the probe line — `log n` layout reads per pass instead of one per target. Taking every read fresh is what lets content growing inside a scrolled container stay correct with no invalidation hook: a cached `offsetTop` table cannot do it, because `ResizeObserver` cannot see `scrollHeight` growth.

### Searchable collapse via native `details`

- **Use case**: An accordion that must animate height and still participate in Find in page / fragment navigation.
- **Example**: `useCollapseMotion(isExpanded)` — delay clearing `detailsOpen` until the leave height animation finishes; call `skipEnterMotion()` before expanding when the browser already opened `<details>` (find / fragment navigation).

### Per-app unique id via `$root` + WeakMap

- **Use case**: DOM `id`/`for` and registry keys that must be unique within an app and SSR-stable.
- **Example**: `getUniqueId` — count on `getCurrentInstance().proxy.$root`; each `createApp` starts at 0. No `useId` (3.5+, above the 3.3 floor) and no `appContext`.

### Local predicate plus optional remote search behind one composable

- **Use case**: Any list-backed picker that needs a synchronous local filter and an async remote one without every caller re-deriving which result wins.
- **Example**: `useListSearch(options, query, { filterMethod, remoteFilter })` (`src/composables/_internal/use-list-search.ts`) returns the list to render plus `pending`; the caller passes props through getters (`filterMethod: () => props.filterMethod`) and never builds the precedence itself. `useRemoteSearch<T>` (`use-remote-search.ts`) owns the 200ms debounce, the request-id race and `pending`; each caller keeps its own definition of "active" — the list uses `remote && needle`, `PTree` additionally requires a settled answer so it can keep rendering `data` until then. Prefer returning the composed result (`listOptions`) over the pieces: it keeps the precedence rule in one file and takes an empty query back to the original array by reference.

### Memoize per-option derived strings by object identity

- **Use case**: A per-keystroke scan over a long option list that rebuilds the same string per option (`label + description`) on every pass.
- **Example**: `getOptionText` caches its result in a `WeakMap<ListOption, string>` keyed by the option object; on a 2000-option list this cut a local filter pass from 0.54ms to 0.21ms, because the concatenation was about half of it. Measure before assuming the matcher dominates: `isFuzzyMatch` already caches its own haystacks by string value, so the remaining per-option cost is the concatenation and the array rebuild.
  - The cache assumes options are stable objects. Mutating `label` / `description` in place does not refresh it — the same trap as any identity-keyed memo. If a caller needs live edits, replace the option object rather than mutating it.
  - Text-value-keyed caches (`fuzzy-match.ts`) do not have that problem but cannot help here: building the key costs as much as the string being cached.

### List selection session

- **Use case**: A popover or menu that updates `v-model` immediately but should only emit `change` when the interaction commits (menu close in multiple mode).
- **Example**: `List` owns toggle via `resolveNextListValue` and emits `update:model-value` with the next value; `useListSelection.apply(next)` stores that value for the open session (no second toggle) and returns whether the overlay should close; `commit()` emits `change` only if multiple selection actually changed. Action menus leave `List` uncontrolled (`modelValue` unbound) so checkmarks never show.

### Shared pointer-gesture composable with an async start gate

- **Use case**: Several components need the same pointer plumbing — axis lock with a deadzone, pointer capture, window-level move/up/cancel, live signed displacement — but each decides differently what counts as a successful gesture (container size vs. a measured action width, flick velocity vs. travel ratio).
- **Example**: `useSwipeGesture` (`src/composables/_internal/use-swipe-gesture.ts`), consumed by `PCarousel`, `PDismissContainer` and `PSwipeCell`. The recognizer owns the mechanics and reports `onPress` / `onFollow` / `onRelease` / `onTap`; consumers supply only policy.
  - Keep the built-in decision optional. `swiped` and `direction` follow `distanceThreshold` / `velocityThreshold` against the container size, and `onRelease` additionally exposes `displacement`, `velocity`, `axisLocked` and the raw event so a consumer measuring something else (PSwipeCell compares against its measured prefix/suffix width) can decide for itself.
  - Gate the start instead of the gesture: `beforeStart` returning `boolean | Promise<boolean>`. Returning `false` discards the gesture — no `onFollow`, no `onRelease`, and the release surfaces through `onTap({ vetoed: true })`. A synchronous `boolean` verdict must short-circuit synchronously; only a thenable defers, so consumers without an async gate keep a fully synchronous pointerdown -> pointermove -> pointerup sequence. Movement arriving while the gate is pending is dropped, and a release inside that window waits for the verdict.
  - `axisLocked` is separate from `swiped`, because a cross-axis rejection and an unmoved tap both report `swiped: false` but must not be treated the same: the first is a cancelled swipe, the second is a tap.
  - `onTap` carries `startEvent` (the pointerdown) as well as the release event. Hit-test what the user pressed, not where the pointer happened to be released.

### Testing scroll-driven components with patched scroll metrics

- **Use case**: Components that read `scrollTop` / `scrollHeight` / `clientHeight` (BackTop, StickToBottom, ScrollProgress). happy-dom performs no layout, so these properties must be stubbed on the element under test.
- **Example**: `patchScrollMetrics(el, { scrollHeight, clientHeight, scrollTop })` defines the three properties as getters/setters over a plain metrics object. Mutate `metrics.scrollTop`, dispatch `new Event('scroll')`, then await one raf plus `nextTick` (`flushRaf`) because listeners are raf-throttled via `scheduleByRaf` / `throttleByRaf`.

### Clock-derived text under SSR hydration

- **Use case**: Any component whose output depends on a clock, a random value or the device rather than on props alone — relative time, a time-of-day greeting. Its server-rendered text can never equal what the client computes on its first pass, so hydration always reports a mismatch.
- **Example**: Put `data-allow-mismatch="text"` on the element holding the value. Vue 3.5 reads it for a `text` / `children` mismatch, silences the warning, and leaves the correction in place — `el.textContent = vnode.children` runs either way. The prerendered text therefore survives as a no-JavaScript fallback and no warning is logged. Proven in `PTimeAgo` (`src/components/time-ago/index.vue`) by rendering with `renderToString` at one clock, hydrating at another, and asserting both the corrected text and the absence of a `Hydration` warning — set the attribute to an unrelated type and the warning returns, so the assertion is not vacuous. Two bounds: name only the mismatch type you mean (`text`, not `""` or `children`) so structural, class and style mismatches still warn.

### Keeping a scrolled-to row off the edge with `scrollPadding*`

- **Use case**: A virtual list that scrolls an item into view should not leave it flush against the edge it aligned to — a row in the last visible slot reads as the last row of the list.
- **Example**: Raise the virtualizer's `scrollPaddingStart` / `scrollPaddingEnd` by one row (`virtualOptions` in `src/components/list/index.vue`: `props.itemSize + 16`). Both are read only by `getOffsetForIndex`, where they set the visibility threshold and the alignment offset, so `scrollToIndex(index, { align: 'auto' })` — from keyboard navigation and from a mount-time scroll alike — keeps one row of space in both directions with no post-adjustment of the offset. The same knob does not exist for a hand-rolled `scrollIntoView({ block: 'nearest' })` path, which needs CSS `scroll-padding` instead (still 8px on `PList`'s non-virtual rows).

### Swipe dismissal from a handle while leave owns `transform`

- **Use case**: A modal or drawer should follow a downward drag and close when released past a threshold, without the drag fighting the enter/leave transition the component already has.
- **Example**: `useSwipeDismiss` (`src/composables/_internal/use-swipe-dismiss.ts`) consumes `useSwipeGesture` from a `[data-swipe-handle]` target and exposes `dragging` and `settling`. It writes a `--swipe-offset` custom property on the panel during tracking (the panel's CSS composes it into its own `translate`, so the layout translate stays the component's), and pointer movement never schedules a Vue render; `data-dragging` marks the state (and drives the handle cursor) while the finger owns the position. Release uses a velocity-seeded, interruptible spring for snap-back: a pull away from the open edge is damped, and the panel drops its clip only while dragging/settling so its `::after` can paint its own background past that edge, while the fully-dismissed edge keeps elastic resistance. Motion reduction skips the spring. The unclip is what lets the same rule cover the gap in both directions, but a child background sitting on a rounded edge will square off for the duration of the gesture. The leave transition keeps `transform` untouched, so a dismissed sheet continues from the finger's position; `onDismiss` returns `false` when the consumer cancels the change. `translate` (not `transform`) is load-bearing: the properties compose, letting drag offset and leave animation run together.

### Mount the overlay only once it has content

- **Use case**: A floating layer rendered once per list row (popover, confirm popover) pays the teleport cost while closed — one extra patch after mount plus a permanent anchor in `body`.
- **Example**: `PPopover` guards `<POverlay>` with `v-if="isRender"` instead of adding a "don't teleport yet" flag to `POverlay`. Closed rows mount neither the overlay nor its teleport; the opened instance pays the usual post-mount move once. A `defer` flag would have to be turned off exactly when content exists, and content outlives visibility during `destroyDelay` — a closed-triggered flag would move a still-visible leave transition back into its trigger's stacking context.

### DOM-less outline tracking over a virtualizer

- **Use case**: A toc/outline over a list that does not keep every entry in the DOM (virtual scrolling): enumeration, active tracking and jump-to all fail through `querySelectorAll` / `getBoundingClientRect` / `getElementById`.
- **Example**: `PAnchor` data mode — `data` carries the outline and `source` (`VirtualListScrollSource`, exported by `src/composables/use-virtual-list.ts`) answers positions. Active tracking bisects `getOffsetForIndex(i, 'start')` against `getScrollOffset()` instead of rects: the active entry sits at the probe line, where the owning list has it rendered and measured, so estimates further away only ever affect jump targets — and jumping goes through `virtualizer.scrollToIndex`, whose dynamic-size convergence is built in. The source is a plain object, but its getters read `triggerVersion` (the composable's returned `scrollSource`), so a consumer's `computed` calling them subscribes to scroll and measurement changes with no explicit `subscribe` plumbing — that reactive read is the contract, document it at the interface. Caveat found the hard way: `getOffsetForIndex` reads `measurementsCache`, which TanStack only rebuilds when someone calls `getMeasurements()` — normally the host render reading `getVirtualItems()`, and the rebuild fires no `onChange`, so there is no self-correcting bump. Call `virtualizer.getVirtualItems()` at the top of each source getter to refresh the cache lazily; otherwise a reader that runs before the list's next render pass (a computed in another component, or synchronous test code) sees `undefined`/stale offsets.

### One component renders the top-layer island

- **Use case**: Every modal surface (`PModal`, `PDrawer`, `PImagePreview`) needs a permanent `<dialog>` for the leave transition, a client teleport, the `data-closing` attribute, the four dialog events and a `[data-dialog-layer-host]` that layers inside the dialog teleport into.
- **Example**: `PDialogLayer` (`src/components/_internal/dialog-layer.vue`) owns all of it and applies `useDialogLayer`; the component slots only the panel (the layer wraps it in its `Transition` and `v-if`) and reads `closeIfAllowed` from the slot props or the exposed instance. Layer targets never come from a component: `getLayerTarget(anchor)` and `useTopLayerTarget()` in `use-layer-stack` both return the dialog's host, never the `<dialog>` itself, and `use-overlay-layer` derives a portal layer's nesting from its `target`.

### Paint order comes from the layer stack

- **Use case**: Two floating layers overlap. Without an explicit `z-index` their order is DOM order, and since `destroyDelay` keeps a closed popover mounted, DOM order is mount order rather than open order — so the layer that opened last can paint underneath, and Escape (sorted by open order) disagrees with what the user sees.
- **Example**: `allocateLayerZIndex()` in `use-layer-stack` returns the highest open layer's z-index plus one, starting from `LAYER_Z_INDEX_BASE` (1000) — bounded by the number of open layers, not by a session-long counter. `PPopover` takes it in `onBeforeShow` and feeds the same number to `--popover-index` and to `POverlay`'s `z-index` (the mask and the Escape sort key); `useOverlayLayer` allocates for a directly used `POverlay` and returns the effective `zIndex` computed; `PMessage` paints in its own band (`MESSAGE_Z_INDEX`, 5000) above every layer. An explicit `z-index` prop always wins and is never renumbered.
