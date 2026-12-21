---
disable-model-invocation: true
name: rolldown-inline-chunks
description: Use when tuning Rolldown/Vite inlineChunks or diagnosing Vite+ build resolution and code-split load trade-offs in a pnpm workspace.
---

# Rolldown `inlineChunks` tuning

Use when configuring, reviewing or benchmarking `output.codeSplitting.inlineChunks`. Prove file-count savings against added gzip bytes before enabling it.

## 1. Verify the real bundler

- Confirm `inlineChunks` is supported by the resolved toolchain (Rolldown ≥ 1.5 / Vite ≥ 8.4.4). Inspect `node_modules/vite/package.json` and the `vite-ssg` peer link under `node_modules/.pnpm/vite-ssg@*/node_modules/vite`; do not trust root package ranges alone.
- In a Vite+ pnpm workspace, read `node_modules/vite-plus/docs/guide/local-cli.md` and run `pnpm exec vp toolchain vite-plus-core`. Alias `vite` to `npm:@voidzero-dev/vite-plus-core@<core-version>`:
  - add the alias to the `catalog` in `pnpm-workspace.yaml`;
  - add `overrides: { vite@*: npm:@voidzero-dev/vite-plus-core@<core-version> }`;
  - add `"vite": "catalog:"` to the root `package.json` and the package that runs Vite (here `packages/docs/package.json`);
  - reinstall and verify `require('./node_modules/vite/package.json')` reports `@voidzero-dev/vite-plus-core` with the expected bundled Rolldown. An override alone does not rewrite an existing auto-installed peer.
- Run the project build and tests on the current configuration first; stop and report if either fails unless the user says to continue.

## 2. Configure only the browser build

- `build.rolldownOptions` applies to SSR builds too. In a `vite-ssg`/dual-build config put client output settings under `environments.client.build.rolldownOptions.output`.
- Require ESM output; keep `preserveModules` and `onDemandWrapping` off. Let `inlineChunks` auto-enable `strictExecutionOrder` when unset.
- Set `preserveEntrySignatures: false` for a standalone app with no external entry consumers; use `'exports-only'` when consumers need exports; `'strict'`/`'allow-extension'` means leave inlining off.
- Keep groups that serve a caching purpose (for example a separate vendor chunk for `node_modules`). Remove groups only when they merely merge small chunks, and measure both variants.

## 3. Measure without polluting the app

- Write build outputs to a gitignored path and measurement scripts/JSON under `node_modules/.tmp-*` or outside the project; Tailwind/content scanners can pick up new project files and alter CSS.
- Use a temporary plugin with `generateBundle: { order: 'post' }` recording per chunk: `fileName`, gzip size, `imports`, `dynamicImports`, and `sourceSize` (sum of transform source bytes per module).
- Skip the hook when `config.build.ssr` is truthy: `vite-ssg` builds client then SSR, and the second build would overwrite client measurements.
- Initial load = entry chunk plus recursive `imports` closure. Route load = layout and page chunks needed to open that route plus their real static-import closure. Verify counts with browser `performance.getEntriesByType('resource')`; HTML `modulepreload` may include unexecuted lazy chunks and omit chunks loaded by static imports.
- Count each file once per visit, gzip each emitted file separately. For Vite, also record linked/loaded CSS separately per load.
- Measure: total JS file count and gzip; each initial load (files/gzip); each route's added files/gzip; visit per entry opening all measured routes (files/gzip, deduped); total JS gzip. Choose routes users actually visit; ask when the code does not reveal them.

## 4. Baselines and value selection

- Build: current config; current with `strictExecutionOrder: true` and inlining off; `maxSize` at 4, 8, 16, 24, 32, 48 and 64 KiB with default `maxDuplicatedSize` (50 KiB). Compare inline builds against the strict-order baseline, because inlining switches strict execution order on.
- Compare files removed from the visit and gzip bytes added to visit and total. Look for a value where visit bytes jump with few more files removed; try one or two values between it and the previous value.
- If copies dominate, estimate `maxDuplicatedSize` from copied chunks using the same source-size calculation as `maxSize`: `sourceSize × copies beyond the first`. Test lower caps around the largest contributors (for example 32, 24, 16, 12, 8, 6, 4 KiB). A lower cap can stop common-chunk copies and let a larger `maxSize` inline single-consumer chunks; re-test `maxSize` after finding the cap.
- Keep the cap only when measured file count and gzip bytes justify it. Pick the smallest `maxSize` at that cap that removes the most measured files; report any alternative that favors moving between pages.
- If removing small-chunk groups helped, say whether to keep the remaining groups.

## 5. Verify, compare and clean up

- Remove measurement plugins, env switches and temp files from config/source; leave only the chosen settings. Rebuild and confirm output is ESM and matches selected metrics.
- Run full build, tests and typecheck. Browser-check every measured page in current and chosen builds: SSR hydration, titles/content, SPA navigation, console errors, and computed styles (CSS rule order can change with chunk order).
- If a CSS order change affects a style, report the conflicting rule and suggest a more specific selector; leave CSS untouched unless order must be preserved, then try excluding CSS modules from inlining and re-measure.
- If behavior changes, test the strict-order baseline to isolate `strictExecutionOrder`; if only inlining causes it, exclude the involved module and report the Rolldown issue.
- Report version updates, baseline/range table, chosen config and reason, comparison with current, check results, and costs for moving between pages and returning visitors after deploy.
- Stop temporary servers and delete temp scripts/output. Leave the final preview running and give its URL only when the task requests it.
