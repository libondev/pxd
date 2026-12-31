# Pitfalls

Known issues and lessons learned during development.

## When to add an entry

Only when the lesson transfers. An entry earns its place when the same class of problem can reach
**other** files, components or features — a shared API, a browser behaviour, a pattern several call
sites are going to repeat.

Skip anything confined to one file, component or feature and hit once: the fix is already in the
code, and the entry only grows this list. That kind of one-off belongs in the commit message or in
a comment beside the fix.

## Format

### {Problem title}

- **Symptom**: What went wrong
- **Cause**: Why it happened
- **Fix**: How to resolve it

---

## Entries

<!-- Add new entries below this line -->

### A focus ring on a child inside an overflow-hidden box is clipped

- **Symptom**: `PCodeBlock`'s scroll area showed only one horizontal line as its focus ring, and a full-width button flush with the rounded border lost its sides.
- **Cause**: `self-focus-ring` paints `outline` outside the element (`outline-offset: 2px`), so any ancestor with `overflow-hidden` clips it; and because `@utility self-focus-ring` nests `&:focus-visible`, composing it with `has-focus-visible:` yields `…:has(…):focus-visible`, which requires the ancestor itself to be focus-visible and never matches.
- **Fix**: Put the ring on the bordered/rounded box with a component CSS rule `.box:has(.scroller:focus-visible) { outline: 2px solid hsl(var(--ring)); outline-offset: 2px }` and `outline-none` on the scroller; for a full-width child flush with the clip boundary, add `focus-visible:-outline-offset-2` beside `self-focus-ring`. Verify with keyboard Tab: the ring must be a complete rounded loop.

### Programmatic `behavior: 'smooth'` breaks JS scroll-position tracking

- **Symptom**: Auto-follow, active-row sync, or jump-to-index inside managed scroll containers (`useStickToBottom`, `PBubbleGroup`, virtualized lists) misread the scroll state: `isAtBottom` flips off mid-animation, a jump gets fought or cancelled by subsequent content growth, or state sync called right after `scrollTo` reads the pre-scroll offset.
- **Cause**: `behavior: 'smooth'` (and `'auto'` when CSS sets `scroll-behavior: smooth`) advances `scrollTop` asynchronously across frames, firing intermediate `scroll` events while layout and virtual measurements keep moving. JS code inspecting `scrollTop` synchronously after `scrollTo`, or classifying intermediate frames as user vs programmatic movement, reads stale or mid-flight positions.
- **Fix**: Always use `behavior: 'instant'` (never `smooth`, and do not forward or branch on a caller's `behavior` option) for programmatic scrolling in scroll-managed components (`useStickToBottom`, `PBubbleGroup`, `PList`, `PTree`, `PTrace`). Every `scrollTo` then settles `scrollTop` synchronously in the same tick, keeping position checks and follow-state updates deterministic.

### An interaction window that parks auto-follow has to end when the view comes back

- **Symptom**: `PBubbleGroup` in a chat sat with its scrollbar at the bottom while the last lines of the transcript stayed out of view. The jump-to-bottom action revealed them, and scrolling up and back down reproduced it. `scrollTop` was always short of `scrollHeight - clientHeight` by exactly the latest growth, and no later update corrected it.
- **Cause**: `useStickToBottom` opened its 350 ms quiet window on an upward wheel as well as on a pointerdown, and any growth inside that window with the container off the bottom ended follow. A wheel that had already returned to the bottom left the window open, so the growth it was never about — the growth a view that is at the bottom must follow — parked follow silently. The window also survived the view coming back to the bottom by scroll, so a chunk after a click was lost the same way.
- **Fix**: A wheel is a scroll, not an interaction: the judge already ends follow for a real upward move, so it no longer opens the window, and neither does a press on the container itself (its scrollbar or empty gutter). The window closes as soon as the view is at the bottom (a scroll landing there, or the composable's own write), and growth that landed while a judgement was pending is re-applied when the judge forgives the move instead of being dropped. A gate that suppresses work on a hot path must not also decide the state it was protecting.

### A formatted value cannot live in a native `type="number"` input

- **Symptom**: `PInputNumber` with `thousands` rendered empty whenever the value came from outside, and logged `The specified value "1,000,000" cannot be parsed, or is out of range.` on blur.
- **Cause**: The browser sanitizes a number input's value to `''` when it is not a valid floating-point number, so anything carrying a separator is dropped by the DOM, not by Vue. It only looked fine while `PInput` discarded `input-type` through an operator-precedence bug; honoring the prop exposed the mismatch.
- **Fix**: Render the native control as `text` whenever the component writes a formatted value, back the lost role with `role="spinbutton"` plus `aria-valuenow/min/max`, keep `inputmode="decimal"` for the keypad, and filter and prefix-validate the keystrokes yourself — a text control no longer strips them.

### A closed `<details>` leaves the first enter with no start value to transition from

- **Symptom**: The first expand of `useDetailsCollapse` (Reasoning, ToolCall, TodoList, Questionnaire) snapped open with no animation while every later toggle animated. Disabling reduced motion made it visible: `--duration: 0` hides the same snap.
- **Cause**: A closed `<details>` renders no content, so flipping `open` and the `grid-template-rows` class inside one style change event gives the browser no rendered `0fr` style to transition from; it starts at the after-change value. Leave is unaffected because `open` is only removed after `transitionend`.
- **Fix**: Commit `open` first, let one style pass land (`nextTick` + read `offsetHeight`), then flip the row.

### A scroll position measurement cannot tell the user from the browser

- **Symptom**: `useStickToBottom` lost follow mid-stream in an AI chat: after a large assistant batch — or after the page re-rendered it as markdown — the view froze a screen away from the bottom and no later update scrolled it back.
- **Cause**: `isAtBottom` was re-measured absolutely on every `scroll` event, and any event whose live distance exceeded the threshold latched it to `false` — permanently, because `stickIfNeeded` gates on it. A programmatic scroll-to-bottom, Chrome's scroll-anchoring compensation for reflowed content above the viewport, and focus scrolling all fire scroll events without the user touching anything, so follow died on its own. Growth that fires no mutation (images, web fonts) left nothing to recover it.
- **Fix**: Treat only an upward scroll past the threshold as user intent — the composable's own stick always scrolls down, so every other event may promote `isAtBottom` back on but never demote it. Disable `overflow-anchor` on the managed container: anchoring compensation is the largest source of scroll events that masquerade as the user, and a container pinned to the bottom wants to move with its content anyway.
- **Related**: the virtualizer in `useVirtualList` leaves the scroll element alone by default (`anchorTo: "start"`, `followOnAppend: false`), which is what makes the direction rule safe under `PBubbleGroup`; a configuration that scrolls programmatically on content updates would need the same distinction.

---

### `animation-fill-mode: both` pins animated values and pins a stacking context with them

- **Symptom**: A page of one-shot entry animations (PReveal, 16 instances) ran fine on load but stayed sluggish while scrolling — the compositor never reclaimed the layers. Dropping `forwards` fixed it with no visible behaviour change.
- **Cause**: Per CSSOM, an element that animated a stacking-context property (`opacity`, `transform`, `filter`) through `@keyframes` **keeps that stacking context when `fill-mode` includes `forwards`**. Holding the *start* frame needs only `backwards`, so `both` bought a permanent context per instance for free — the browser can no longer merge those layers, and every scroll frame re-composites them. `backwards` only covers the delay / before phase, which is the whole reason the paused state was written as `animation-play-state: paused` + `fill-mode` in the first place.
- **Fix**: Declare `animation-fill-mode: backwards`, never `both`, when no end state needs pinning. The implicit `to` frame already resolves to the element's own value, so nothing has to be pinned after the animation ends.
- **Related**: the same rule makes `will-change` on a long-lived selector a liability rather than a hint — the repo's `.pxd-transition--fade-*-active` classes carry `will-change` only because Vue removes them when the transition ends.

### A missing observer API must degrade to the visible state, never to an invisible one

- **Symptom**: An element that fades in on scroll stayed at `opacity: 0` forever when `IntersectionObserver` was unavailable — server rendering, or a browser without the API. Nothing threw; the content was simply gone.
- **Cause**: `useIntersectionObserver`'s pooled spec returns `undefined` from `create()` when the API is missing, so no observer is acquired and the callback that would clear the paused state never runs. The paused state came from CSS (`animation-play-state: paused` + a fill mode holding the `from` frame), which applies during SSR and hydration just as it does on the client.
- **Fix**: Arm the gating only once an observer instance actually exists (`const gated = computed(() => trigger === 'viewport' && !!observer.value)`) and leave the element running otherwise.
- **Testing note**: `vi.stubGlobal('IntersectionObserver', undefined)` reproduces it — `createObserver` checks `typeof globalThis.IntersectionObserver === 'undefined'`. The stubbed global must be restored afterwards, since the pool is module state that outlives the test.

### Non-pooled observers are never disconnected, so a target keeps waking dead scopes

- **Symptom**: Unmounting a component that called `useMutationObserver` leaves its observer running — callbacks reach a disposed scope — and every mount/unmount cycle adds another permanent one. `useMotionReduced` inherited it once per caller, each instance also repeating the same root `getComputedStyle` read per mutation batch.
- **Cause**: In `src/utils/observer.ts`, `cleanup()` reached `disconnect()` only inside `if (pool)`. `pool` is assigned solely for pooled specs, and mutation observers cannot be pooled, so their instances were released by clearing the ref and never stopped. Clearing the ref is not enough: the DOM keeps an observer alive for as long as the node it observes is reachable.
- **Fix**: Branch inside `cleanup()` — `observer.value?.disconnect()` when `pool` is unset. Never disconnect unconditionally: for a pooled spec `observer.value` is the *shared* instance, and stopping it while `count > 0` silences every remaining subscriber.
- **Testing note**: `vi.spyOn(MutationObserver.prototype, 'disconnect')` with `stop()` from `runWithScope` pins it. happy-dom delivers neither callback, so "no further callbacks arrive" cannot be asserted directly.

### Per-caller shared state belongs in the module, not in a scope

- **Symptom**: One `<html>` attribute change made every subscriber repeat the same forced style recalc; on Vue 3.3 each one also re-rendered although the value never changed.
- **Cause**: N subscribers each owned a copy of the derived state. Vue 3.4 compares a computed's old and new value before triggering, but 3.3 triggers on any recompute, so moving the value into a ref that nothing owns is not enough — the recompute itself has to be deduplicated.
- **Fix**: `useMotionReduced` keeps one module-level `MutationObserver` behind a subscriber count, held only while someone listens, and assigns the new value through a shared `shallowRef`: assigning an unchanged value already skips the notify step, so subscribers never wake for the mutations that do not reach `--duration`. The cost stays at one read per batch regardless of subscriber count.

### A resize observer is a proxy for content change, and a blind one inside a scrolled container

- **Symptom**: PAnchor's outline goes stale — headings that arrive late are never listed — while the `ResizeObserver` on `document.body` that is meant to notice looks like it fires.
- **Cause**: The body box moves on reflows that cannot change an outline (fonts, images), and never moves when content grows inside a height-capped scroll container (a `height: 400px; overflow: auto` pane stayed 402px while its `scrollHeight` went 24 -> 2024). The scroll element is no better: with `html { height: 100% }` its box is pinned to the viewport (484 against a `scrollHeight` of 2416), and a viewport resize fires it in neither case.
- **Fix**: Observe what the reader reads. `readOutline` derives entries from element identity, text and `id` alone, so PAnchor watches through `useMutationObserver` (`childList`, `subtree`, `characterData`, `attributeFilter: ['id']`) scoped to `scrollTarget ?? document.body`, and `useScrollspy` binds a `resize` listener whenever the scroll listener is `window`.
- **Testing note**: happy-dom delivers neither callback; `tests/helpers/setup.ts` mocks both constructors (`installResizeObserverMock` / `installMutationObserverMock`) and `fireAll()` replays the recorded targets. A synthesized record resolves through `ObserverSpec.resolveTarget` when its `target` is the observed element — the non-pooled path looks descendants up with `contains`, which is why mutation observers must not be pooled. Replacing `scrollHeight` / `scrollTop` with getters is not a way around it either: the mocks cannot re-measure a replaced property, so drive scroll state with a local `scrollTo` mock plus synthetic `scroll` events and assert the follow path through a deterministic public API (`stickIfNeeded` / `forceStickToBottom`) rather than through an observer.

### Per-frame DOM measurement inside a pointer handler

- **Symptom**: Dragging or scrolling a long list stutters hard, with `getBoundingClientRect` dominating the profile and cost growing with rendered rows instead of staying flat.
- **Cause**: `getBoundingClientRect` forces synchronous layout, and a hit test that walks every row pays that flush per row per event. At 8000 rows: 8001 forced reads for one `pointermove`, against 1 for a pointer near the top.
- **Fix**: Measure once into a cache keyed to something that survives the event, then do arithmetic. `rect.top + container.scrollTop` is scroll-invariant, so only a changed row count or a changed `data-index` at the window start invalidates it. Re-measure with a counter rather than trusting the shape of the loop.

### happy-dom renders zero rows for a virtual list

- **Symptom**: A `useVirtualList` component mounts with the correct `totalSize` style and an empty content box; `findAll()` for the row selector returns 0, so every "fewer than N rows" assertion passes regardless.
- **Cause**: happy-dom's `getBoundingClientRect` returns zeroes and cannot be overridden from the prototype chain, so `scrollRect` stays `{ width: 0, height: 0 }` and `getVirtualItems()` returns an empty window. Injecting rects per element (`stubRows` in `tests/components/tree.test.ts`) only covers elements the test already holds.
- **Fix**: Treat virtualization as unverified here: assert the spacer height and the option wiring, not row counts. A real assertion about the window needs a browser-mode run.

### Flat row lists must not depend on volatile per-row state

- **Symptom**: Every selection click costs time proportional to the whole visible list, even though two rows changed.
- **Cause**: `checked` / `indeterminate` lived per row, so a selection change rebuilt every row object. Keeping them out gives rows a stable identity, but that was not the cost: at 5000 rows the rebuild was 0.89 ms of a 157 ms click — 87% was the template render walking the visible rows.
- **Fix**: Keep volatile state out of the row object and read it at render time, and budget for the parent still re-rendering every visible row: this pays off only under `virtual`, and `derive()` stays O(total) regardless. Measure the split before promising a speedup.

### Property access cannot reach a kebab-case slot name

- **Symptom**: `<slot name="item-content">` never renders even though the consumer passes it, while a sibling `<slot name="header">` works; the component silently falls back to its default markup.
- **Cause**: `useSlots()` returns the raw slot map, so `slots.itemContent` looks up `itemContent` and never matches `item-content`; the compiler does not normalise the two spellings.
- **Fix**: Look the slot up by its exact name — `slots['item-content']`, or `$slots['item-content']` in the template — **at render time**. Never behind a `computed`: `useSlots()` returns the map Vue rewrites between renders, so `computed(() => !!slots.item)` caches the first answer and a slot the parent starts passing later never renders (Vue 2.7 exposed slots reactively, which is why the computed used to work).

### Volar error cache shows deleted identifiers

- **Symptom**: After removing an unused variable from an SFC, the Problems panel still reports it at the old line while grep shows it is gone.
- **Cause**: Volar keeps a stale diagnostics snapshot when the file is edited by an external process (several edit tool calls in one session).
- **Fix**: Trust `pnpm check:type` and `pnpm test`; re-open or reindex the file to clear the entry.

### Collapse `v-show` hides content from Find in page

- **Symptom**: Find in page cannot match text inside a collapsed PCollapse panel, and unlike native `<details>` the panel does not auto-expand on a match.
- **Cause**: `v-show` sets `display: none` and Find in page skips that subtree. `hidden="until-found"` is the HTML primitive for it, but Vue coerces `hidden` to a boolean attribute, so the string cannot be bound reliably.
- **Fix**: Use native `<details>`/`<summary>`. Keep `open` true during the leave height animation, then remove it; skip enter motion when `toggle` opens the element without a click (find / fragment navigation).

### Scheduled shallowRef refresh misses in-place prop mutations

- **Symptom**: A heavy computed result moved to `shallowRef` stops updating when callers mutate array/object props in place.
- **Cause**: Watching the raw prop reference only tracks replacement, while the original computed chain tracked nested reads made while building derived data.
- **Fix**: Watch the computed dependencies that still read the prop contents, then schedule the heavy `shallowRef` refresh from those dependencies.

### RAF throttling does not isolate synchronous consumer work

- **Symptom**: A continuously controlled component still drops frames after pointer updates are throttled with `requestAnimationFrame`.
- **Cause**: Each frame synchronously emits both the live model update and the committed change event, so consumer listeners remain in the rendering hot path.
- **Fix**: Emit only `update:model-value` during interaction, then synchronously process the final pointer position and emit `change` once when the interaction commits.

### Slot children may be wrapped in Fragments

- **Symptom**: Reordering top-level slot VNodes does not reorder items rendered by a template `v-for`.
- **Cause**: Vue can wrap the generated VNodes in a `Fragment`, leaving only one top-level slot child.
- **Fix**: Recursively flatten `Fragment` children at the owning slot boundary before applying order-dependent behavior.

### A slot child is a vnode, not the element it renders

- **Symptom**: `PPopover as-child` reported "needs exactly one element child" for a slot that held exactly one `PButton`, so it kept rendering the wrapper.
- **Cause**: `slots.default()` returns nested arrays — the `renderSlot` result sits inside the slot function's own array — and the single child may be a component vnode, which has no element of its own until it mounts. Filtering the top level for `typeof vnode.type === 'string'` finds neither case.
- **Fix**: Flatten the slot children first, accept one element *or* component vnode as the candidate, then resolve the element through a function ref's `$el` and reject anything that is not an `HTMLElement` (a multi-root child's `$el` is a text anchor).
- **Related**: a component whose root gains a sibling — the trigger plus a panel — has no single root element any more, so `instance.vnode.el` is a text anchor and `useAgentNode` needs an explicit `el`.

### Deep selectors require scoped styles

- **Symptom**: A parent state class updates, but descendant component layout rules never take effect.
- **Cause**: Vue's `:deep()` transform only applies to scoped style blocks; in a regular `<style>` block the browser receives an unsupported selector.
- **Fix**: Use ordinary descendant selectors in global component styles, or add `scoped` when the rules require `:deep()`. The library itself uses no scoped styles.

### Forwarding slots in v-for re-renders every child on each parent update

- **Symptom**: Selecting a date in PCalendar re-rendered all 42 day cells per click while only 2 changed in the DOM.
- **Cause**: `patchFlag & 1024` (`DYNAMIC_SLOTS`) makes `shouldUpdateComponent` return `true` unconditionally, and forwarded slot children (`_: 3`) get that flag whenever the owning component's own slots are unstable.
- **Fix**: Do not forward user slots inside `v-for` children — render the child without slot children when the user slot is absent (`v-if="$slots.default"` branch plus a slot-less `v-else`), so unchanged cells skip via the props path. `v-memo` would also fix it but adds per-cell memo bookkeeping; setting `useSlots()._ = 1` works but rides on undocumented SlotFlags.
- **The guard has to wrap the child, not the slot**: `<template v-if="$slots.x" #x>` compiles through `createSlots` (`_: 2`) and sets `DYNAMIC_SLOTS` on the one remaining child, so it pays the cost even when the condition is false. Two child tags, one carrying the slot templates and one carrying nothing, is what makes the no-slot case cheap.
- **A plain element never needs the split**: `shouldUpdateComponent` only runs for component vnodes, so a `div`/`li`/`button`/`a` in a `v-for` should give the default content to `<slot name="x">fallback</slot>` instead of branching on `$slots`.
- **Runtime, not just compile time**: `normalizeChildren` re-reads forwarded slots (`_: 3`) on every parent render — `_: 1` (STABLE) when the wrapper's own slots are stable, otherwise `_: 2` and `patchFlag |= 1024`. So a forwarding wrapper inherits the caller's slot stability; check the flag on the rendered vnode before blaming the template.
- **Community**: vuejs/core#9380 is the same report; vuejs/core#9427 stopped `v-for` slot content that references no scope variable from being forced dynamic. Re-measure before adding a guard to a new component — the compiler keeps getting better at this.
- **A forwarded slot is not only a compile problem**: `PStelect`'s `#empty` used to forward `$slots.empty`, which kept `_: 3` on the list and made the guard pointless — even the two-branch version still re-rendered it. Moving the copy to `PList`'s `empty` prop removed the slot entirely, and the list now skips when its props are unchanged (`tests/components/select.render.test.ts`). When a wrapper forwards a slot only to pass **data** (text, label, count), make it a prop.
- **Related**: the props path fails the same way when a rebuilt object prop gives the child a new identity — `shouldUpdateComponent` compares prop *values*, so pass the fields that matter instead of the whole row object. Count renders by `instance.subTree` identity: `instance.vnode` is replaced on the skip path too and cannot tell the two apart.

### Vue test warnings: unresolved components and reactive component props

- **Symptom**: `pnpm test` prints `[Vue warn]: Failed to resolve component: PSpinner` / `RouterLink` even when the `v-if` branch rendering them is never taken; and `Vue received a Component that was made a reactive object` when a test passes a component object (`icon`, `separatorIcon`) through mount props.
- **Cause**: Two mechanisms. `resolveComponent()` calls hoist out of `v-if` at compile time, so the lookup warns on every render. And Vue Test Utils' `baseMount` stores props in `Vue.reactive({})` so `setProps` re-renders, deep-wrapping component objects in proxies — which `createVNode` flags as a performance hazard.
- **Fix**: Import library sub-components in the SFC (`import PSpinner from '../spinner/index.vue'`), stub host-provided ones (`RouterLink: RouterLinkStub` in `global.stubs`), and pass component objects as `markRaw(Component)` in mount props — matching what consumers should do when storing components in reactive state.

### happy-dom drops `color-mix` declarations, and `wrapper.vm` is typed from props only

- **Symptom**: Asserting `wrapper.attributes('style')` for PShimmerText's `backgroundImage` returns only the custom-property declarations, and numeric ones lose their unit (`--xs: 196;`). Casting `wrapper.vm.shimmerStyle` instead fails type-check with TS2339.
- **Cause**: happy-dom's CSS parser silently drops values it cannot parse (`color-mix(in oklab, ...)`), and custom properties always serialize as raw strings, so Vue never appends `px`. Separately, vue-tsc types `wrapper.vm` from props/emits only — `<script setup>` bindings exist on the render proxy at runtime but not on the public instance type.
- **Fix**: Assert through the vm with a cast — `expect((wrapper.vm as any).shimmerStyle.backgroundImage).toContain('#F5EBD9')` — or `defineExpose` the state when it should be public API. For numeric custom properties, assert the unitless form.

### Optional modelValue unions that include boolean default to false

- **Symptom**: Multi-select `v-model` starts as `[false, selectedValue]` instead of `[selectedValue]` when the parent omitted `modelValue` or passed `undefined`.
- **Cause**: Vue infers a `Boolean` runtime prop whenever the TypeScript union contains `boolean`. An omitted Boolean prop is cast to `false`, and `toArray(false)` becomes `[false]`.
- **Fix**: Keep `modelValue` typed as `string | number | (string | number)[] | null` (no `boolean`) unless a real boolean value is required. When aggregating multiple values, treat only `string`/`number` scalars and arrays as selections—not `false`.

### `cn` drops custom `text-*` utilities from variant class lists

- **Symptom**: A utility such as `text-trim-both` vanishes from the DOM when the same element also carries a font-size class built through `createTailwindVariant`, while it survives in a plain static `class` attribute.
- **Cause**: `cn` merges with tailwind-merge, which groups every `text-*` utility it recognises. An unknown/custom `text-*` class in the base is treated as a conflicting member of that group and is removed when a later `text-*` class (e.g. `text-xs`, or a colour variant) is appended.
- **Fix**: Register custom font-size scales in the `font-size` class group of `src/utils/cn.ts`; otherwise keep a custom `text-*` utility out of a variant base when the variants themselves add `text-*` classes, or wrap it in a non-`text-*` form (e.g. an `[@media]`/arbitrary variant or a dedicated CSS rule). Static class attributes are unaffected because they never pass through `cn`.

### KeepAlive only caches stateful component vnodes

- **Symptom**: `keep-alive` looks wired up but switching away and back resets the panel state anyway.
- **Cause**: `<KeepAlive><Component :is="slotFn" /></KeepAlive>` makes the child a function component (shapeFlag `FUNCTIONAL_COMPONENT`), and KeepAlive's cache branch only accepts `STATEFUL_COMPONENT` (`shapeFlag & 4`) or suspense (`& 128`) children. Everything else falls through `current = null; return rawVNode` and is re-created on every activation.
- **Fix**: Put a real component in between. `src/components/_internal/slot-render.ts` (`PSlotRender`) renders slot content inside `defineComponent`, and KeepAlive then caches it. Never hand a slot function to `<component :is>`.

### Self-registering children never reach the first render pass

- **Symptom**: A container whose header is built from registered children renders an empty header during SSR and on the first client frame; items appear only after mount.
- **Cause**: A child registers in its `setup`, which runs while the parent's subtree is being patched — after the parent's render already read the empty registry. SSR never re-renders, so the markup is absent from the HTML.
- **Fix**: Take a data prop (`options`) and render from it. PSplitter was the last holdout: its registry only ever read the element to run `compareDocumentPosition`, and the order came from the array it was about to render anyway — registering an element purely to sort it is not measuring it. `useOrderedChildren`, `contexts/resizable.ts`, `PSplitterPanel` and `PSplitterHandle` went with it.

### Isolating repeated slot content behind a wrapper component does not pay for itself

- **Symptom**: Every row/slide re-renders whenever the container re-renders — hovering one row of a 200-row PList invoked the `item` slot 40200 times per sweep.
- **Cause**: Children declared in a `v-for` with slot content get `DYNAMIC_SLOTS`, so `shouldUpdateComponent` returns `true` for all of them. The content is *not* the shared-render-effect problem it looks like: a scoped slot function is invoked by the child that renders it, so reactive reads inside it already land in that child's effect.
- **Tried**: A stateful wrapper taking the slot function as a `render` prop plus stable scope props (`PCarouselItemSlot` / `PListItemSlot`). It does skip unchanged content — counters prove the wrappers rendered once while the container re-rendered hundreds of times — but it is slower: PList 200-row hover sweep 1.38s -> 1.70s; PCarousel 20 slides x 200 swipe frames 23.0ms -> 57.6ms.
- **Fix**: Keep the inline `<slot>`; rebuilding a row/slide vnode tree is cheaper than the per-item component vnode + `shouldUpdateComponent` path the wrapper adds to every container render. Both wrappers were measured and reverted.
- **Both outcomes are the same root cause, and `PTrace` found the way out when the rows *are* their own component anyway.** A `v-for` child compiled with slot content carries `DYNAMIC_SLOTS` (`1032`), so it patches whatever its props say; a `v-if` branch *without* content does not. Passing the caller's slot function down as a plain prop (`cellSlot: slots.cell`) keeps the child's vnode slot-free and the function's identity stable, so `shouldUpdateComponent` finally compares props: a 500-row trace went 35ms -> 4.7ms per arrow key with a `#cell` in use, and 4.6ms against `PTree`'s 5.0ms. Render the content through a one-line helper component (`src/components/_internal/slot-render.ts`), never `{{ slot() }}` — `toDisplayString` throws on a vnode array.

### Roving tabindex without a key handler locks keyboard users out

- **Symptom**: Only the selected tab is reachable with the Tab key, and arrow keys do nothing.
- **Cause**: `:tabindex="active ? 0 : -1"` implements half of the APG tabs pattern; the arrow/Home/End handler is the other half. Without it the inactive tabs are unreachable.
- **Fix**: Drive the handler from `useListNavigation` + `useListKeyboardController`, keep the navigation index in sync with the active value, and move focus with `scrollToIndex` so the selected tab stays visible.

### `git checkout-index -f -a` skips files that only differ in line endings

- **Symptom**: `pnpm fmt:eol` rewrote `src/` files but left `.md` and other documents on CRLF.
- **Cause**: With `* text=auto eol=lf` in `.gitattributes`, a CRLF working copy is *content identical* to the LF blob, so git treats such a file as up to date and skips it even with `-f`.
- **Fix**: `scripts/lint/fmt-file-eol.js` rewrites the tracked files directly. Rewriting invalidates the index stat entry, which makes `git status` report the file as modified although the blob is unchanged, so the script re-adds the rewritten files whose bytes still match the blob — `git update-index --refresh` does not clear this.

### Per-gesture recognizer state must be reset by the terminal handler

- **Symptom**: In a pointer recognizer, a tap is treated as vetoed after the previous gesture was vetoed — the next tap silently stops working.
- **Cause**: Per-gesture state (`startVerdict`, the start gate, axis lock) was initialised in the `onStart` callback, which only fires once movement passes `swipeThreshold`. A tap never reaches `onStart`, so it reads whatever the *previous* gesture left behind.
- **Fix**: Clear the state in whichever handler ends the interaction (`onEnd`, `onTap`/`onIdle`, `onCancel`) instead of at the start of the next one. If a terminal handler must await something before it can classify the gesture, capture what it needs in locals first — the deferred callback must not read fields that have already been reset.
- **Testing note**: a hand-built drag that presses and releases at the same `clientY` never crosses the drag threshold, so it reads as ignored — move between the two events.

### ARIA role states are gated on interactivity, not just whitelisted

- **Symptom**: A pointer-only splitter carried `aria-valuenow` / `aria-valuemin` / `aria-valuemax` / `aria-expanded`, none of which the accessibility tree may expose.
- **Cause**: `aria-expanded` is not a `separator` state at all — it marks control over *visibility*, which folding a panel never does. The `aria-value*` trio is listed for `separator` only while the element is focusable *and* its value is known, so dropping `tabindex` and the key handler silently voided all four.
- **Fix**: A splitter is binary — either a focusable separator (`tabindex="0"`, the value properties and a key handler arrive together) or a non-focusable structural divider carrying only `aria-orientation`, `aria-controls` and `aria-disabled`. Extra state goes in `aria-valuetext`, the role's only free-form field. Read a role's *conditional* wording before adding its states; the supported-state list is not the whole rule.

### The docs dev server scaffold overwrites a newly created component page

- **Symptom**: A freshly written `docs/components/<name>.md` reverts to a one-section stub ("New component description.") shortly after being saved.
- **Cause**: `packages/docs/scripts/vite-plugin-file-create-watcher.ts` hooks `watcher.on('add')` on `src/components` while the docs dev server is running. Creating the component's `index.vue` makes it run `update-exports` and then unconditionally `writeFileSync` a scaffold page over `<name>.md` — including one that already has full content.
- **Fix**: Create `index.vue` first, let the scaffold write the page, then write the real docs content afterwards (the watcher only fires on `add`, not `change`). Same applies to composable pages for new `src/composables/*.ts` files.

### A PPopover wrapper must not derive its `model-value` from a fallback getter

- **Symptom**: A component wrapping `PPopover` opens from the trigger but its own close command does nothing — the popover stays on screen while the component reports `update:model-value` as `false` and runs the confirmed action anyway.
- **Cause**: The popover's rendered truth is the internal `useDelayDestroy` `visible` ref it seeds once from the prop, so the prop is an imperative command: only a *change* in `props.modelValue` reaches `handlePopoverShow` / `handlePopoverHide` through the `watch`. A wrapper that feeds `:model-value="props.modelValue ?? localVisible"` freezes that value whenever the parent supplied one, so writing `localVisible` never produces a change the popover can observe.
- **Fix**: Make a local ref the only source passed down (`localVisible = shallowRef(props.modelValue ?? false)`), let `watch(() => props.modelValue)` merely mirror the parent into it, and have close/set paths write the ref plus `emits('update:model-value')`. Every open and close then reaches the popover as a real prop change.
- **Testing note**: Assert DOM state (`data-visible` on `.pxd-popover--wrapper`), not just `emitted('update:model-value')` — an event can fire while the popover stays open.

### A menu keymap steals characters from a search input

- **Symptom**: Typing in the filter input above a `PList` selects an option instead — a space picks the active row mid-word.
- **Cause**: `useListKeyboardController` keymaps written for menus map `' '` to `activate`, and the handler is bound where the menu would own focus. Once an input owns focus, every printable key must reach it.
- **Fix**: Give the searchable variant its own keymap without `' '` and bind the handler to the input's `keydown` (it bubbles to the popover wrapper anyway, which still covers the non-searchable case). Focus the input on open, or set `auto-focus-element` so the focus trap targets it — a manual `focus()` can otherwise be undone by the trap's `initialFocus`.
- **Related**: `filterListOptions` is synchronous by design; a remote search goes through `remote-filter`, which is request-id guarded — `use-remote-search.ts` behind `useListSearch` for `PSelect` / `PCommand`, `use-mention-suggest.ts` for `PMention`.

### Selected labels must resolve from the full options, not the filtered ones

- **Symptom**: The trigger of a filterable select goes blank as soon as the search text excludes the current selection — the value is still set, only its label disappears.
- **Cause**: Resolving the label from the list's current `options` makes it a function of the filter; an option the query drops has no row to resolve against.
- **Fix**: Resolve from the unfiltered source (`useSelectedListItems(() => props.options || [], modelValue)`) and pass the filtered array to `PList` only.

### A component that reads the clock in `setup` needs the clock frozen in its tests

- **Symptom**: Two `PTimeAgo` cases failed by exactly one unit — `'in 3 hours'` came back as `'in 2 hours'`, `'5 seconds ago'` as `'6 seconds ago'` — and both read like an off-by-one inside the component.
- **Cause**: Two mechanisms, one per case. The component captures `now` in `setup`, which runs a fraction of a millisecond after the test evaluated `Date.now() + 3 * HOUR`; the difference is therefore *just under* three hours, and `Math.floor(abs / HOUR)` floors it to two (a past value adds that same fraction, which is why only the future case failed). Separately, Vitest's fake clock *is* `Date`: `vi.advanceTimersByTime` advances the very time `vi.setSystemTime` sets, so setting `T + 5s` and then advancing one second makes the interval callback read `T + 6s`.
- **Fix**: Freeze the clock (`vi.useFakeTimers()` + `vi.setSystemTime`) whenever an assertion sits on a bucket boundary, so the test and the component read the identical instant. To drive an interval, only advance it — `advanceTimersByTime(5 * SECOND)` fires it five times and lands on five seconds; never `setSystemTime` beforehand. Restore with `vi.useRealTimers()` in `afterEach`.

### A delay derived from data must be clamped before it reaches `setTimeout`

- **Symptom**: Scheduling an update for the moment a label changes fires in a tight loop and pins a CPU core. A 400-day-old `PTimeAgo` asks for a 330-day delay; nothing throws, the page simply never idles.
- **Cause**: The delay is coerced to a 32-bit signed integer. Node warns and substitutes 1 ms (`TimeoutOverflowWarning: 3000000000 does not fit into a 32-bit signed integer`, and the same for `TimeoutNaNWarning`), browsers follow the spec and set it to 0. Either way the callback runs at once and reschedules the same delay. `NaN` arrives through the same door: an unparseable date makes the age `NaN`, and `Math.max` / `Math.min` carry it into the delay.
- **Fix**: Hold every delay below the 32-bit limit — clamp it, or simply refuse to schedule one that is longer than the behaviour is worth (`PTimeAgo` stops at a day) — and never schedule a non-finite one (`Number.isFinite(delay)`). A constant delay such as a fixed 60 s interval cannot reach this; only a delay computed from the data can.
- **Testing note**: Assert through `vi.spyOn(globalThis, 'setTimeout')` and check the delay argument. Rendered output cannot expose a broken clamp, because the failure mode is a hang rather than a wrong value.

### A vertical drag is the same gesture as a vertical scroll, and only a hold can tell them apart

- **Symptom**: Dragging a node on touch scrolls the page instead; the drag dies with a `pointercancel` before it starts. With a mouse the drop indicator stays on the row that was under the pointer *before* anything scrolled, so the node lands a scroll away from where it was released.
- **Cause**: Two mechanisms. A pointer drag down a list is the same gesture as panning it, and `touch-action` is read when the pointer goes down, so swapping it mid-gesture is too late — the browser owns the gesture and the drag only sees the cancellation. Separately, cached row rects are content offsets that survive scrolling on purpose, but the origin they are read against is a *snapshot* of `containerRect.top - scrollTop`; it goes stale on the first scroll of the list, the page or a wheel.
- **Fix**: Gate touch and pen behind a hold (300ms in `use-tree.ts`) and let a move inside that window cancel the arming — the browser is already panning. Once the hold passes, a non-passive `touchmove` that calls `preventDefault()` is enough to stop the scroll, because a finger that has not moved yet has not started one; register it only after the hold, or every touch pays for a blocking listener. Refresh the origin and re-resolve the target on every scroll (a `scroll` listener on the container and on `window`), since the wheel can move the rows under a pointer that never moved.
- **Do not auto-scroll a drag you do not own**: two attempts at edge auto-scroll — first walking outwards through the page, then scoped to the dragged list — were both removed in favour of letting the browser scroll. A pointer drag has to fight the browser for the gesture, and every edge test reads a box that some scroll can move; the trees that ship no scrolling code (antd/rc-tree, Element Plus) get away with it because native HTML5 DnD hands the gesture to the browser. Following the scroll is all a drag needs: a `scroll` listener on the container and on `window` that refreshes the origin and re-resolves the target.
- **Related**: `setPointerCapture` on the scroll container keeps `pointerup` arriving when the drag is released outside the window; release it behind a `hasPointerCapture` check, which returns false where `releasePointerCapture` throws.

### A repeat interaction with an open popover emits no `show`

- **Symptom**: A wrapper that restarts its auto-close countdown on the popover's `show` event resets nothing when the same trigger is clicked again — and with `toggleOnTrigger` left at its default, that second click closes the popover instead.
- **Cause**: `show` / `visible-change` fire only on a real visibility change, so re-activating the already active trigger goes through `updateActiveTrigger` and stays silent; the interaction itself surfaces as `trigger-click`, which `activateTrigger(trigger, toggleOnTrigger)` emits before it decides between hide, reposition and open.
- **Fix**: Restart the timer on `trigger-click` and pass `:toggle-on-trigger="false"` (`PHint`, `src/components/hint/index.vue`), so a repeated interaction keeps the rendered element and only resets the deadline.
- **Related**: A wrapper also cannot reach the popover's own wrapper element to pause on hover — `PPopover` renders it internally and teleports it to `body`. Bind those listeners on the root element the wrapper renders inside the `content` slot.

### A drag ends with a click the browser makes on its own

- **Symptom**: Releasing a drag back on the row it started from toggles that row — it gets selected, checked or expanded, none of which the user asked for.
- **Cause**: The browser dispatches a `click` after `pointerup` whenever both share an ancestor, and a drag that returns to its starting row does exactly that. A drag crossing into another row sends the click to the common ancestor instead, which is why only the same-row case misbehaves.
- **Fix**: Keep a flag for the gesture that actually moved something, clear it on the next `pointerdown`, and ignore clicks while it is set (`didDrag()` in `use-tree.ts`, checked by the tree's click handlers). Clearing it at the end of the gesture is not enough: the click arrives after the drop has already been committed and the session reset.

### A callback option typed `MaybeRefOrGetter` is invoked when passed bare

- **Symptom**: A predicate handed straight to a composable option (`useListSearch(options, query, { filterMethod })`) never filters: `toValue` calls it with no arguments and treats the boolean result as the value.
- **Cause**: `toValue` resolves a function by calling it, so `MaybeRefOrGetter<SomeFn>` cannot distinguish a callback value from a getter that returns one. Every callback-shaped `MaybeRefOrGetter` in the repo (`filter-method`, `remote-filter`, `itemSelector`, …) has this shape.
- **Fix**: Always wrap at the boundary — call sites pass `() => props.filterMethod` — and read the option with `toValue` inside the composable. Never assume a bare function reaches the composable unchanged.

### A promise prop must not be the return value of a watcher getter

- **Symptom**: `watch(() => props.promise, subscribe, { immediate: true })` works until the promise rejects — then Vue logs `Unhandled error during execution of watcher getter` and the rejection surfaces again as an unhandled promise, in tests as Vitest's "Unhandled Errors" (`PHint`, `src/components/hint/index.vue`).
- **Cause**: `watch` with a getter runs it through `callWithAsyncErrorHandling`, which attaches `res.catch(err => handleError(err, instance, WATCH_GETTER))` to any promise the getter *returns*. The getter returns the `promise` prop itself, so the rejection is reported as a component error, and in dev `handleError` rethrows it into a promise nothing observes. One rejection a consumer already handles thus produces both a Vue warning and an unhandled rejection.
- **Fix**: Subscribe from `watchEffect` (its callback goes through `callWithErrorHandling`, which ignores return values), or make the getter return a wrapper such as `() => [props.promise]`. Attaching the handler in `setup` directly is also unaffected — only the returned value path is.

### A virtualizer scroll command issued at mount resolves to nothing

- **Symptom**: `scrollToIndex()` (or `scrollToOffset()`) called from a `useVirtualList` consumer's `onMounted` does nothing at all, while the identical call from a keyboard or pointer handler works — `PList` scrolling to the first selected option is the case that surfaced it.
- **Cause**: `new Virtualizer({ count: 0 })` gets its real count only from `useVirtualList`'s own `onMounted`/watcher, so no render has read `getVirtualItems()` yet when the consumer's hook runs. `getOffsetForIndex` reads `this.measurementsCache[index]` directly (not through `getMeasurements()`), gets `undefined` and `scrollToIndex` returns early — it never reaches `scrollToFn`, so the reconcile loop cannot recover either. The spacer height is still `0px` in that tick as well, which would clamp the offset to 0 via `getMaxScrollOffset()`.
- **Fix**: Defer the command by one tick, so the re-render pushes the count, the measurements and the content height before the offset is computed (`scrollToFirstSelected` in `src/components/list/index.vue`). Any `useVirtualList` consumer scrolling on mount needs the same `nextTick` — `tree`, `virtual-list` and `bubble` reach `scrollToIndex` from handlers only today.

### POverlay locks the root, so slotted content must re-enable pointer events

- **Symptom**: An overlay panel built on `POverlay` renders correctly but ignores every click; only Escape still closes it.
- **Cause**: `useLayerScroll` puts `pointer-events: none` on `<html>` while a layer that locks the page is open, and `pointer-events` is inherited. `POverlay` re-enables it only on its own mask, not on the slotted panel. Its `z-index` prop likewise styles the mask, not the slot.
- **Fix**: Give the teleported panel `pointer-events-auto`. If it is not a top-layer dialog, give it its own stacking value; `PImagePreview` now renders its own `<dialog>`, so the top layer owns the order and no local `z-index` is needed.

### `whitespace-pre` content leaks its intrinsic width into the ancestor layout

- **Symptom**: `PToolCall` widened its own container (and the surrounding chat column) whenever a payload line was long, instead of scrolling inside the payload box.
- **Cause**: `overflow-x: auto` + `max-w-full` clamp the *used* width only. While an ancestor measures intrinsic width — a flex item's automatic minimum size, a grid `1fr`/`auto` track, `fit-content` — the percentage `max-width` resolves as `none`, so the `<pre>`'s min/max-content width is the width of its longest unbroken line and propagates up the whole chain.
- **Fix**: Give the scroll box `w-0 min-w-full` (`width: 0` makes the intrinsic contribution 0; `min-width: 100%` restores the full container width at layout time), so the payload scrolls and nothing above it grows.

### A drag must not accumulate from the value it clamped

- **Symptom**: A splitter stops at its minimum width and the rest of the gesture is swallowed — continuing left never folds the panel, and the caller has to fake a negative minimum to keep the pointer alive.
- **Cause**: The pointer delta was applied to the *rendered* size, which had already been clamped to the bounds, so each frame started from the floor and the extra travel was discarded.
- **Fix**: Keep the pointer position as its own value in gesture space, apply deltas to that, and derive the render size (`max(pointer, min)`) from it. Fold detection compares the pointer, not the render size; the clamp belongs on the way out, never on the way in.

### Writing into a symlinked `dist` overwrites the sources

- **Symptom**: Building while `dist` was left as the `dev:lib` stub (`unbuild --stub`) — via `build:core`, `build:lib`, and therefore `pnpm publish` through `prepublishOnly` — compiles the library straight into `src/`: loaders overwrite `src/components/*/index.vue` and friends in place.
- **Cause**: The stub makes `dist` a symlink to `src`, and mkdist writes into `distDir` without `lstat`-ing it first, so every `dist/...` path resolves through the link to `src/...`. `gen-css-files.js` guarded itself (`assertRealDist`), but nothing removed the stub before the mkdist step that runs first in every build pipeline.
- **Fix**: `scripts/build-core.js` unlinks `dist` before calling mkdist when `lstatSync` reports a symlink — `rmSync` on a link removes the link itself, never the target. Any new script that writes into `dist/` needs the same check, or must run after `build:core`.

---

### A typed emit cannot take a union of event names

- **Symptom**: `vue-tsc` rejects `emits(event, payload)` where `event: 'add' | 'remove'`, complaining that `Argument of type '"add" | "remove"' is not assignable to parameter of type '"remove"'`.
- **Cause**: `defineEmits<T>()` turns every key into its own overload `(evt: K, ...args: T[K]) => void`. A union key has to satisfy all of them at once, so it collapses onto the last overload and the payload tuple of the other event no longer matches.
- **Fix**: Branch on the event name at the call site so each `emits()` receives a literal — `if (event === 'add') { emits('add', emoji) } else { emits('remove', emoji) }` (`src/components/reactions/index.vue`). Giving both events the same payload tuple also works, but it flattens the public API for the sake of one helper.

---

### An outside-click check must anchor on the press, not on the browser's `click`

- **Symptom**: Dragging a control inside a `PPopover` (the `PEffortSlider` track, text selection in an input) and releasing with the pointer outside the popover closed it, discarding the value the drag had just committed.
- **Cause**: `useOutsideClick` listened to `click` on `document` and read `ev.target`. When a press and its release land on different elements the browser dispatches `click` on their nearest common *ancestor* (the same mechanism as "A drag ends with a click the browser makes on its own"), so a drag that started inside the popover surfaced as a `click` on `body` — indistinguishable from a real outside click.
- **Fix**: Judge outside-ness by where the gesture started: pass `eventName: 'pointerdown'` so a press inside the popover can never become an outside event, whatever the release does (`src/components/popover/index.vue`, matching the `swipe-cell` call site, Radix `DismissableLayer`, Floating UI `useDismiss` and VueUse `onClickOutside`, which are all press-anchored). Any new `useOutsideClick` consumer that dismisses on outside interaction should anchor on the press the same way; the composable's `click` default only suits listeners that never fire mid-drag.

---

### Stale fsModuleCache entries make whole suites uncollectable

- **Symptom**: Entire suites fail at collection with `TypeError: Cannot read properties of undefined (reading 'config')` pointing at the file's first `describe` — no test inside runs. Only specific files are hit; an identical copy of the file under another name passes, and editing the content changes nothing.
- **Cause**: vite-plus's `fsModuleCache` (default `node_modules/.vitest-cache`) is a transform cache keyed by file path. A stale entry — left behind by a rename/refactor of the test file or its imports — no longer matches the current module graph, and the mismatch surfaces inside Vitest as this TypeError instead of a resolution error.
- **Fix**: Run `vp test --clearCache` (or delete `node_modules/.vitest-cache`) and rerun. `node_modules/.vitest` and `node_modules/.vite` are different caches — clearing them does nothing for this.

### A `visually-hidden` input must not let its containing block escape the control

- **Symptom**: Clicking a PSwitch inside a height-capped PModal shifted the whole modal: header/content/footer moved up inside the box, empty space appeared below the footer, and the state persisted across further clicks (either toggle direction). The modal box itself never moved — its `scrollTop` jumped to the maximum.
- **Cause**: The control root had no `position: relative`, so the `visually-hidden` checkbox (`position: absolute`, auto insets) resolved its containing block to the nearest positioned ancestor — the fixed PModal, several ancestors up. Chromium lays such an input out at the end of that containing block's content (measured: bottom = `scrollHeight`), which hands every `overflow` ancestor in between a phantom scroll range even though the flex layout fits exactly. Focusing the input (any label click runs scroll-into-view) then scrolled the `overflow: hidden` modal to its max, sliding its children up inside the unchanged box.
- **Fix**: Establish a local containing block at the control root: `relative` on the label of PSwitch / PCheckbox / PRadio / PSegmentedItem, on PChoiceboxItem's option row, and on PRollingNumber's root (its a11y text span is `visually-hidden` too). Any new component rendering a `visually-hidden` (or any `position: absolute` + auto-inset) element must sit inside a positioned ancestor whose box contains the intended spot; otherwise an overflow container further up gains scrollable range that focus scrolling will use.
- **Related**: PReactions' `visually-hidden` span is contained only because the PPopover wrapper is itself `absolute` — that safety is incidental to the wrapper, not to PReactions.

### A box measured with `getBoundingClientRect` is already scaled by an ancestor `zoom` / `transform`

- **Symptom**: `PEffortSlider`'s value label drifted backwards over the last few percent of a drag and sat misaligned at both ends, but only in apps that render the composer inside a globally `zoom`ed or `scale`d wrapper. The thumb itself tracked the pointer correctly, and the same label was exact on the unscaled docs page.
- **Cause**: The label shift was derived from `getBoundingClientRect().width` yet applied as a `translate` in CSS px. Rects are viewport pixels: an ancestor `zoom: 1.5` reports a 240px track as 340px, while the shift is still consumed unscaled. Inside the clamped zone that multiplies the shift by the zoom factor, so the label moves by `(1 - zoom)` x pointer distance — negative for `zoom > 1`, a literal backwards slide — and stops short of the edge at 100%.
- **Fix**: Measure layout pixels whenever the value becomes a px offset: `clientWidth` / `offsetWidth` stay in unzoomed local units under both `zoom` and `transform` (Chromium: a 100px box under `zoom: 2` gives rect 200 and `offsetWidth` 100). Keep `getBoundingClientRect` for pointer math, where `(clientX - rect.left) / rect.width` cancels the scale.
- **Testing note**: happy-dom has no layout, so `clientWidth` / `offsetWidth` read 0 — stub them per element with `Object.defineProperty(el, 'clientWidth', { configurable: true, value: 100 })` (`stubWidths` in `tests/components/effort-slider.test.ts`).

### Async positioning must gate the reveal, not race the enter transition

- **Symptom**: A popover sometimes paints at its previous/default coordinates and then jumps a few pixels when the floating position resolves. The shift is easiest to see when `destroyDelay` keeps the old wrapper mounted, so there are stale coordinates to reveal.
- **Cause**: `useDelayDestroy.show()` schedules `visible = true` on its own double RAF. `handlePopoverShow()` starts that promise before awaiting `computePosition()`, so `await visiblePromise` only orders the caller's completion, not the reactive `data-visible` flag. A slow `computePosition()` can therefore lose the race and reveal the wrapper before its first position is written.
- **Fix**: Keep wrapper visibility false until the initial `syncPosition()` resolves (`isVisible && positionReady`), and set the readiness flag only after positioning. If reduced-motion CSS uses `display: none` for the hidden wrapper, use `visibility: hidden` instead so the wrapper can still be measured.
### Auto-follow must not be gated by a measurement taken at mount

- **Symptom**: `PBubbleGroup` opened at the bottom on a first visit, but a remount over already loaded items (leave to another route, come back) sat at the top of a scrollable list, with the jump-to-bottom button working.
- **Cause**: `useStickToBottom` gated `stickIfNeeded` on `isAtBottom`, and the container-element watcher ran on the flush *after* the virtual list's first render — so `update()` measured a content that was already taller than the viewport with `scrollTop` still 0, latched `isAtBottom` off, and no later resize, mutation or scroll ever re-enabled it. The mount stick could not win: `PBubbleGroup`'s `onMounted` runs before `useVirtualList` sets `count`, so the content had no height yet. A first visit hid it because the items arrive over IPC, i.e. long after the mount flush.
- **Fix**: Follow is its own flag, broken only by an upward move past the threshold that the layout does not explain, decided one frame after the move so the height a correction was compensating for has landed; mount sticks once when the container attaches, and a scroll that lands at the bottom resumes follow. The lesson transfers to anything that decides "should I react to growth" from a live geometry read: read it from an event that carries intent, not from a snapshot whose timing depends on the mount flush order — and never infer intent from a delta that layout can also produce. The second half of the same lesson: the size that defines the predicate is produced by the virtualizer's measurement passes, and the last pass can land *after* the write with no box or node left to observe, so the predicate has to be re-asserted frame by frame until the geometry stops moving instead of being written once per event. The same interaction that causes a resize must also *end* follow when it moves the view off the bottom: skipping one stick while keeping the flag on just delays the yank to the next measurement pass.

---

### A detached node has no siblings, so read neighbours before `remove()`

- **Symptom**: Deleting a mention chip always put the caret at the start of the text *after* the chip — including a forward delete, which must land before it — and the `previousSibling` branches of the caret fallback never ran.
- **Cause**: `deleteMentionElement` read `mention.previousSibling` after `mention.remove()`. A detached node reports `null` for both neighbours, so those branches were dead code and every deletion fell through to the `next` fallback, which happens to be correct for a backward delete and therefore looked intentional.
- **Fix**: Snapshot `next` and `before` before the removal. Any DOM surgery that needs a neighbour afterwards — caret placement, merge decisions, focus fallback — must capture it first.

### Programmatic DOM writes are not in the browser's undo stack

- **Symptom**: `PMention`'s docs promised native `Ctrl/Cmd+Z`, yet a removed chip never came back, an inserted chip could not be undone either, and what a few more undo steps restored depended on the browser.
- **Cause**: The chip lifecycle is `range.insertNode()` / `element.remove()` — script writes into the editable. Native history records what the *editing engine* did (typing, paste, and the snapshots it takes around them); a script mutation gets no entry, so undo walks past it. Chromium sometimes restores a region snapshot that happens to contain the chip, which makes the behaviour look browser-specific instead of absent.
- **Fix**: Do not promise undo for content a component writes itself. Either hand the consumer what it needs to restore (`PMention` emits `mention-remove` with the value before the removal) or route the write through a command the engine records. "Uses the native contenteditable history" stops being true the moment a chip is inserted by script.

### Closing a popover must not restore focus when the user pressed outside

- **Symptom**: Opening `PMention`'s suggestions and then clicking another field (or a send button) pulled focus straight back into the editor — the click landed, but the caret jumped out of the control the user had just chosen.
- **Cause**: The wrapper restored the caret on every `hide`, and `hide` fires for every close path. `restoreCaret()` defers one tick (the popover's focus trap has to deactivate first), so it ran *after* the browser had focused the outside target.
- **Fix**: Only an in-place close (Escape, a pick, a programmatic close) returns focus. `PPopover` emits `outside-click` before it hides — record that, skip the restore, and clear the flag on `show`.
- **Testing note**: happy-dom does not move focus on `pointerdown`, so `document.activeElement` cannot pin this either way; the guard needs a browser check.

### A trailing plain space in a text node is not durable

- **Symptom**: A mention chip inserted `chip + U+200B + ' '`, and the space was gone the moment the user typed the next character — the value came out as `@Alicex`. Backspace then needed three presses to delete the chip: the space, the invisible anchor, and only then the chip.
- **Cause**: Chrome normalizes a trailing collapsible space out of the text node as part of the next insertion, so the character lands *before* it and the space disappears. Verified over CDP against a bare contenteditable: `"\u200B "` + typing `x` gives `"\u200Bx"`. The anchor then sits between the caret and the chip, which is why each invisible character costs its own key press.
- **Fix**: Use `\u00A0` for a separator that must survive typing and normalize it back to a space when serializing (`CHIP_SEPARATOR` in `src/utils/mention-html.ts`), and treat the chip's `U+200B` + separator prefix as one unit when deciding whether a deletion targets the chip.
- **Related**: the same class of problem hits any inline token whose separator is ordinary whitespace — the DOM is not a stable place to keep it.

### A control must not write state the current view derives

- **Symptom**: With the tree's search active, clicking an arrow still emitted `expand` / `update:expanded-keys` and stored the key, while the rows never moved — under `search-matches-only` the arrow showed collapsed next to children that were already visible, and clearing the query then revealed a collapse the user had asked for while reading hits.
- **Cause**: `useTreeRows` derives `expanded` from "the next row is deeper" whenever a query is on and skips the `expanded`-based prune, so `expandedKeys` has no effect on that view; the toggle entry points (`toggleNode`, `ArrowRight` / `ArrowLeft`) still wrote it.
- **Fix**: Gate every toggle entry point on the same flag the row builder reads (`searching`), and render the arrow as a non-interactive indicator while it is set (`switcher-disabled` on `PTreeNode`, press falls through to the row). Any filtered view that derives a state instead of reading it needs the same split.

### `pnpm fmt` rewrites files the change never touched

- **Symptom**: A small mention-component change left 24 modified files; 16 differed only by semicolons, quote style, Tailwind class order or a missing final newline.
- **Cause**: The committed tree is not formatted by the current `oxfmt` / Tailwind-sort config, so a repo-wide `vp fmt` normalises every stale file. `pnpm check:fmt` lists the same files on a clean checkout — that is how to tell pre-existing churn from your own.
- **Fix**: Format only the paths you changed — `pnpm exec vp fmt <paths…>` takes file arguments — or revert the rest afterwards (`git checkout -- <paths>`); keep `check:fmt` failures that also exist on `HEAD` out of the diff.


### Moving a type local changes the runtime prop the compiler infers

- **Symptom**: After `MaybeRefOrGetter` moved from `vue` into `src/types/shared/utils.d.ts`, `PVirtualList` rendered nothing: `enabled` was `false` at mount even though no caller passed it, so the virtualizer reported `count: 0`.
- **Cause**: `@vue/compiler-sfc` resolves a prop's type through *relative* imports but not through an external package. While the type came from `vue` it stayed unresolved and produced no runtime prop; the local definition resolves to `boolean | Ref<boolean> | (() => boolean)`, so the compiler now emits a **Boolean** prop — and an omitted Boolean prop is cast to `false`. Same mechanism as *Optional `modelValue` unions that include boolean default to `false`*, reached through a type import instead of the declaration.
- **Fix**: Never let `MaybeRefOrGetter<T>` reach `defineProps`. Give the component its own plain prop (`VirtualListProps extends Omit<VirtualListOptions, 'enabled'>` plus `enabled?: boolean`) and an explicit `withDefaults` value, keeping the `MaybeRefOrGetter` shape for composable options only.
- **Related**: any type alias that gains or loses a local definition can change prop inference. Resolving a previously external type is a runtime change, not a type-only one — check the props of every component whose `types.d.ts` mentions it.

### A default `aria-label` names every instance the same

- **Symptom**: `radio-group` shipped `aria-label="Radio Group"` and `toggle-button-group` `"Toggle Button Group"` (and `choicebox` fell back to `'Choicebox Group'`). Two groups on one page carried the same name, so a screen reader read duplicates and an agent could not pick between them.
- **Cause**: A group's name is its purpose — "Sort order", "Notification channels" — and the component cannot know it. A default shaped like the widget type reads like a name while carrying no information, and the fallback silently hides the missing prop.
- **Fix**: Ship no default; the app passes `aria-label` or the group stays unnamed, exactly like a bare `role="radiogroup"`. An unnamed control is honest and gets flagged in review; a duplicated name looks correct and is not.

### `toEqual([[value]])` on `emitted('change')` encodes the event's arity

- **Symptom**: Giving `change` a second argument (`details`) failed 47 assertions across 12 files with `expected [ 'x' ] to deeply equal [ [ 'x' ] ]`, none of which mentioned `details`.
- **Cause**: `emitted()` returns argument tuples, so `toEqual([[value]])` asserts the payload *and* the arity. The event gained a parameter, the tuple grew, and the payload slid one level in.
- **Fix**: Assert payloads through `tests/helpers/changes.ts` — `changePayloads(wrapper)` for the list, `lastChangePayload(wrapper)` for the last call. One helper absorbs the arity change; adding the next argument then touches no assertions.

### A native event in a public payload cannot be reproduced by an api call

- **Symptom**: `input`, `number-input` and `active-graph` passed the DOM event they were handling as the second argument of `change`. Driving them through their own api (an agent's `setValue`, a programmatic write) had no such event to pass, so the payload shape depended on *how* the value was set.
- **Cause**: A DOM `Event` is a trace of the interaction, not part of the value being reported. Anything that writes the same value without an interaction has to invent one, and an invented event is indistinguishable to the consumer from a real one.
- **Fix**: Keep interaction traces out of the payload; report `(value, details)` from every path. Where a consumer truly needs the trigger, `details.reason` names it and `details.source` says who caused it. `tour`'s `change` lost its `step` the same way — it is derivable from `index`.
### A component's name must not be read from a control in its content

- **Symptom**: `PSplitter` reported the aria-label of the first info button inside its panel as its own name, so a step that looked right on the snapshot resized the panels instead of pressing that button. `calendar` answered to "Previous year", `carousel` to its indicator dot, `tabs` to its scroll arrow, and an untitled `drawer` or `modal` to "Close".
- **Cause**: `accessibleName` fell back to the first descendant `button` and then the first descendant `input` for every element, so any container with a control in its slot was named after it. Naming by content is only true for the element that *is* the control.
- **Fix**: A component declares which of its own parts names it (`namedBy: 'button'` for a trigger-driven `popover`, `menu`, `select`, `split-button`, `expand-button`; `namedBy: 'field'` for `date-picker` and `time-picker`). Nothing else is inferred, so a container without `aria-label` reports no name and a step reaches it by `ref` — the state the docs already promise.
### A container's press surface is the buttons it renders, not its subtree

- **Symptom**: `PSplitter` listed a panel's info button in its own `buttons`, so an argument-less `press` clicked a control the app had written; the same icon showed up wherever the tooltip that carries it sat.
- **Cause**: `buttonsOf` walked the component's whole subtree, so app markup in a slot was indistinguishable from buttons the component renders. Content a component *reveals* — a swipe cell's action, a dialog's footer, a popover's trigger — is genuinely its own, so the rule cannot be structural; each component has to say which elements it presses on.
- **Fix**: `pressRoots` defaults to the component's own element; a component that only arranges app markup declares `pressRoots: () => []` (`resizable`, `list`, `steps`, `virtual-list`, `stick-to-bottom`), and `press` refuses rather than reaching in. An app that wants one icon out of reach puts `data-agent-hidden` on the icon itself, which keeps the rest of its component addressable.

### A closed layer must lose focus before it is hidden from assistive tech

- **Symptom**: Selecting an option in `select` printed `Blocked aria-hidden on an element because its descendant retained focus` in Chrome, naming a list item and the popover wrapper, and only sometimes.
- **Cause**: The closing panel gets `aria-hidden` / `inert` in the render that follows `isRevealed`, but the focus trap released in a post-flush watcher and focus-trap 8 defers its return with `delayReturnFocus: true`, so focus was still inside for that render. Chrome blocks the hide, which also keeps the closed panel in the accessibility tree.
- **Fix**: `useFocusTrap` releases on the pre flush and sets `delayReturnFocus: false`, so focus is back on the trigger before the panel is hidden. Every layer that hides itself from AT owes the same order.

### A JS-driven spring must opt out of the panel's idle transitions

- **Symptom**: A swipe snap-back painted behind the spring's inline `translate`, lagged after release, and could not be caught at the position the user saw. A reduced-motion reset could also animate despite requesting no release motion.
- **Cause**: `transition-appearance` includes `translate`, so every spring-frame write was CSS-interpolated instead of taking effect on that frame.
- **Fix**: Keep `translate` out of the panel's idle `transition-property` list — the drag writes `--swipe-offset`, which the panel adds to its own `translate` — and let the spring own that offset until it finishes; reduced motion can then clear the inline offset without a transitional frame. No state-attribute guard is needed: the enter/leave transition owns `transform` while the drag owns `translate`, so the two never compete.
- **Related**: A `v-if` leave never patches the leaving element, so attributes from the last drag render are still on it when the leave class runs. A `transition: none` guard keyed on `data-dragging` / `data-swipe-settling` therefore outranks the leave class, Vue measures no transition, and `after-leave` closes the native dialog on the same tick — cutting off the backdrop fade. That is why the panel keeps `translate` out of its idle transitions instead of guarding the state attributes.

### Tailwind's translate variables are unitless zeroes, so `calc()` rejects them

- **Symptom**: A panel whose CSS composed its drag offset with `calc(round(nearest, var(--tw-translate-y, 0px), 1px) + 80px)` ignored the offset on narrow screens and only moved because `translate-z-0` supplied a fallback value.
- **Cause**: Tailwind registers `--tw-translate-x/y/z` with `syntax: "*"` and an initial value of `0`, a `<number>`. `calc(0 + 1px)` and `round(nearest, 0, 1px)` are invalid, so the whole declaration is invalid at computed-value time and `translate` falls back to its initial value. On wide screens the same variables hold `-50%`, which is valid, so the failure only appeared at one breakpoint.
- **Fix**: Never do length math on Tailwind's translate variables. Give the drag a dedicated registered `<length>` variable (`@property --swipe-offset { syntax: '<length>'; inherits: false; initial-value: 0px }`) and let each responsive branch own its own `translate` rule; the registration also stops a per-frame write from invalidating the whole subtree.

### A rebuilt options array is not new content

- **Symptom**: A `PSelect` in `multiple` mode jumped back to the first selected option on every pick, throwing away the position the user had scrolled to, although the option list itself never changed.
- **Cause**: `PList` restored its scroll from a watcher on the `rows` array identity. A caller that re-creates its options array on re-render — `:options="options.map(...)"`, or a computed derived from the selection — made that watcher fire on every pick even though the rows were byte-for-byte the same. The watcher could not tell "the content changed" from "a new array holds the same content".
- **Fix**: Watch a signature of the item rows (`itemKeys` in `src/components/list/index.vue`) so the restore runs when options arrive or really change, not when the container is merely re-created. Any watcher whose condition means "the content changed" has to compare the content, not the identity of the array that carries it.

---

### SSR must not render a body teleport on the first paint

- **Symptom**: After `vite-ssg build`, choosing the docs header's search threw `InvalidStateError: Failed to execute 'showModal' on 'HTMLDialogElement': The element is not in a Document`, after a `Hydration completed but contains mismatches.` log. `PMessage`, `PBackTop` and every demo dialog also disappeared from the built page, while the same page worked in dev.
- **Cause**: `vite-ssg` injects only the main render buffer, never `ctx.teleports`, so the pre-rendered `<body>` had no teleport anchors. Vue's `hydrateTeleport` starts every `to="body"` teleport at `body.firstChild`'s next sibling — `#app`'s next sibling — so each teleport matched whatever the previous one had just mounted; `handleMismatch` removed that node and mounted itself. The last teleport with content survived, and any component whose ref pointed at an earlier node kept patching detached DOM. The same trap exists in Nuxt (only `#teleports` is SSR-supported) and in any custom `renderToString` + hydrate setup.
- **Fix**: Never render a `<Teleport to="body">` in the first paint. The internal `PClientTeleport` (`src/components/_internal/client-teleport.vue`) renders nothing until mounted, so SSR emits nothing to match and the client appends it after hydration; its `disabled` path keeps an in-place teleport (`PBackTop` with `append-to-body=false`) in the SSR output. `useDialogLayer` also watches `dialogRef`, because a layer that starts visible has no dialog when `onMounted` runs. A component that teleports on its first render must use `PClientTeleport`; hosts that author their own SSR teleports still have to inject `ctx.teleports` or use `<ClientOnly>`.

### A component's own `<button>` submits the enclosing form unless it says otherwise

- **Symptom**: A `PInputNumber` inside a `<form>` submitted when its stepper was pressed, a `PSelect` submitted as soon as its trigger was clicked, and a closeable `PTag` or a `PTabs` tab did the same.
- **Cause**: `<button>` defaults to `type="submit"`. `PButton` is polymorphic (`<Component :is="as">`) and never set a type, so the select trigger, split button and every other `PButton` submitted; the components that render their own `<button>` copied the tag without one.
- **Fix**: `PButton` and `PTag` render `:type="as === 'button' ? 'button' : undefined"` before `v-bind="attrs"`, so an explicit `type="submit"` still wins when a form needs one; every raw `<button>` in a component carries `type="button"`. Auditing `src/components` for `<button>` and `<Component :is>` tags without a type is the regression check.

### A boolean state prop is not a message

- **Symptom**: `PInput`, `PTextarea` and `PInputOtp` accepted `error?: boolean | string`, but the string never rendered — callers passed a message and saw only a red border.
- **Cause**: The prop conflated "this control is invalid" (a state the control can style) with "show this message" (chrome the control does not own).
- **Fix**: Controls expose `invalid?: boolean` and set `aria-invalid`; the message belongs to the form item. `select` / `list` keep `error` for load failures, so validation cannot reuse that name.

### An imperative wrapper that short-circuits the engine drops its timers

- **Symptom**: Calling `PPopover`'s exposed `show()` while a hide was still inside its `hide-delay` repositioned the panel and then let the pending hide close it — the second call did not cancel the first.
- **Cause**: The wrapper took a shortcut on `isRevealed` and skipped `handlePopoverShow()`, which is the only place that calls `clearHideTimer()`.
- **Fix**: Route an imperative method through the engine's own show/hide before adding what the engine skips (here: a reposition for an already revealed panel). Mirroring the visible state in a wrapper means re-implementing every timer and guard the engine owns.

### A scrollbar nested inside another scroller sits out of sight

- **Symptom**: `PCodeBlock` capped its height and put `overflow-y: auto` on the body, while the `<pre>` inside kept `overflow-x: auto`. A payload wider and taller than the box showed no horizontal scrollbar until the reader scrolled to the very bottom of the content, so long lines looked unreachable.
- **Cause**: The horizontal scrollbar is painted at the bottom of the box that owns the scroll range. An inner scroller's height is its full content height, not the visible height, so its scrollbar lands outside the capped area.
- **Fix**: One scroller owns both axes: the body takes `overflow: auto` and the `<pre>` grows to `w-max min-w-full` instead of scrolling. An overlay that must stay clear of that scrollbar (the clip fade) has to live *inside* the scroller — a sibling is painted above the scrollbar and blurs it — and its flow height is cancelled with `-mt-16` so the pinned band adds no scroll range.

### A dialog's Escape is the native `cancel`, so a layer above owns the keystroke

- **Symptom**: Pressing Esc with a popover open inside a modal closed the dialog underneath as well, or the popover was left open while the dialog closed; and a handler that only listened to `cancel` never closed in tests.
- **Cause**: A modal dialog has two Escape routes — the browser's own close request (delivered as `cancel`, and the spec's "a canceled keydown suppresses the request" rule is not honored by every engine) and any document `keydown` listener. Routing both is how a single Esc closes two layers.
- **Fix**: The dialog's only Escape entry is `cancel`: prevent it, ignore it when a portal layer consumed the keystroke, otherwise run the guarded close. `use-layer-stack` hands `keydown` to the topmost portal layer only — it consumes the press whether or not it closes, so a layer that keeps Escape disabled no longer closes the dialog underneath — and records the keystroke it consumed (`consumeEscapeHandledByPortal()` clears the flag on read; `keyup` clears it too) so the dialog's `cancel` for that same press is a no-op regardless of engine. The document listener is attached while any layer is open — even only a dialog — so the flag is reset by every Escape, not by the previous one.
- **Testing note**: happy-dom's `<dialog>` never synthesizes `cancel` from a keydown. `tests/helpers/dialog.ts` `pressEscape()` dispatches the keydown and, unless it was handled, the `cancel` a browser sends; `{ forceCancel: true }` models an engine that ignores the keydown's `defaultPrevented`.

### A modal `<dialog>` already contains and returns focus

- **Symptom**: The dialog layer ran a hand-written Tab trap and disabled its return-focus option, because the browser's modal containment and focus return already did the same thing.
- **Cause**: Treating `<dialog>` like a `fixed` div with a native close button still means hand-owning focus, the way every non-native modal has to.
- **Fix**: Dialogs rely on native containment and return; only an explicit `initialFocus` target is applied, post-flush and watching `[dialogRef, visible]` so a layer that starts visible (its dialog arrives with the client teleport) also gets it. Adding `trap` or `returnFocus` back to a dialog scope duplicates the browser.

### Animating a non-composited property makes `filter: blur()` re-rasterize every frame

- **Symptom**: `PBorderBeam`'s glow layer (`filter: blur(22px) saturate(1.3)`) kept the main thread busy even off-viewport, and the blur cost repeated every frame it orbited.
- **Cause**: `offset-distance` is not a compositor-only property, so an element animated with it repaints each frame. Any `filter: blur()` on that element runs a full Gaussian rasterization per frame, not once per layout — unlike `transform`/`opacity` animations, which the compositor replays without a repaint.
- **Fix**: Soften the light spot with a pre-softened gradient plus a multi-stop `mask-image: radial-gradient(...)` on a larger box instead of blurring a moving element. Per-pixel lookup filters such as `saturate()` stay cheap and can be kept. The bloom layer still uses `filter: blur()` — worth the same treatment if it shows up in profiles.

---

### `throttleByRaf` keeps only the first call's arguments

- **Symptom**: A drag or pointermove handler scheduled through `throttleByRaf(apply)` applied the first move of a frame and ignored every later one, so the thumb or tooltip landed on a stale client position.
- **Cause**: `throttleByRaf` drops the arguments of any call made while a frame is already queued: the wrapper runs the callback with the first call's arguments, not the latest ones. Passing `e.clientX` directly into the throttled function looks like "latest wins" but is "first wins".
- **Fix**: Keep the newest input in a local variable and call a zero-argument scheduler that reads it, as `useTrackDrag` (`src/composables/_internal/use-track-drag.ts`) does with `lastClientX` + `scheduleMove()`. The same holds for a final synchronous apply on release: update the variable, cancel the scheduler, apply once. `scheduleByRaf` has the same shape for "run once per frame" callbacks.

### A queued rAF callback outlives the component that scheduled it

- **Symptom**: After an unmount mid-interaction (dragging a `PScrollArea` thumb, hovering a `PUptimeBar` strip), one more animation frame still ran the handler against a torn-down component.
- **Cause**: `scheduleByRaf` and `throttleByRaf` hold a pending frame handle that is not owned by any listener; removing listeners or detaching does not cancel it.
- **Fix**: Call `.cancel()` on every scheduler in `onBeforeUnmount`, `onScopeDispose` or the composable's `detach`/`cancel` path — alongside the listener cleanup, not after it. A guarded handler that reads a cleared ref is only a symptom mask.
