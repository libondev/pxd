# Use PXD

You are a coding agent. `agent-install.md` set PXD up in a project; this guide is what comes after — how to find out what the library does, and how to write code against it. Read a component's page before you use that component: its props, slots, events and exposed methods are stated there and nowhere else, and a prop name you guessed is a broken build.

## Where to read the docs

The package ships its documentation as raw Markdown, one file per page, so nothing you read carries the site around it:

- `node_modules/pxd/docs/README.md` — the index: every guide, component and composable page, matching the installed version.
- `node_modules/pxd/docs/components/<name>.md` — one component page.
- `node_modules/pxd/docs/composables/<name>.md` — one composable page.

The online mirror is `__SITE_URL__/llms.txt` (every page, one line each); any page URL with `.md` appended is that page's raw Markdown. The rendered page at the same URL without `.md` carries the site's layout, navigation and hydration payload — do not read it.

## Find the page

Open the index, then read only the files you need. A component's file name is its own name without the `P` prefix, kebab-cased: `<PDatePicker>` is `components/date-picker.md`, `<PApprovalCard>` is `components/approval-card.md`, `<PInput>` is `components/input.md` (under `node_modules/pxd/docs/`). Composables keep theirs: `useMessage` is `composables/use-message.md`.

The online index also lists the home page and the component overview, which are built from `.vue` files and have no Markdown source. Nothing you need for writing code is on them.

## Read the page

A component page opens with what the component is for, then `vue demo` blocks in the order the page wants you to meet them. Each block is real, runnable code with its template — copy it and adjust it rather than re-deriving the markup. The tables come last and they are the contract:

- `## Props` — name, type, default, meaning. Take the name exactly as it is written, kebab-case included.
- `## Slots` and `## Events` — what the component offers outward. Events are kebab-case, so an `update:model-value` entry is `@update:model-value` in a template.
- `## Methods` — what a `ref` on the component exposes.
- A table named after a sub-component (`## ButtonGroup Props`) belongs to `<PButtonGroup>`: the page documents a family, not a single tag.

Composable pages have their own shape: `## Exports` for the signatures, `## Types` for the types those signatures mention, `## Params` for the options.

## What no single page tells you

- **`useMessage()` or `useLoadingBar()` on their own show nothing.** Each dispatches to a component that has to be mounted, and only to the one whose `group` matches the call's `group` — both sides default to `default`: `<PMessage group="..." />` and `<PLoadingBar group="..." />`.
- **Theming is the `.dark` class on `<html>`**, flipped by `<PThemeSwitcher />` or `useColorScheme()`, which stores `'dark'`, `'light'` or `'auto'` (`auto` follows the OS) under the `pxd.color-scheme` key in `localStorage`. Scale, locale and overlay motion go through `<PConfigProvider>`: `size` is `sm`, `md` or `lg` and is inherited by every descendant, `locale` takes one of `pxd/locales/*` and merges a partial object over `enUS`, `enter-motion` and `leave-motion` switch overlay transitions off.
- **Durations come from the `--duration` custom property** (0.2s by default), which drops to `0` on its own under `prefers-reduced-motion`. Set it to `0` for a build that never animates.
- **Popovers become bottom sheets on small screens**, so lay out against that rather than against a panel floating next to its trigger.
- **The bridge is opt-in and separate from the components.** `createAgent()` from `pxd/agent` exposes `snapshot`, `act` and `query` over the components that declare themselves, so a model can drive the page without reading the DOM. A component is reachable only once it is wired; the guide lists which ones are. Read `/guide/agent.md` before promising an agent can do something in this app.
- **Entry points.** Components resolve from templates through the resolver; composables, locales and utils come from `pxd/composables/*`, `pxd/locales/*` and `pxd/utils/*`; the agent bridge comes from `pxd/agent`; anything else named is imported from `pxd`.

## If the local docs are missing

`node_modules/pxd/docs/` matches the installed version. When reading the online mirror instead, the site documents the latest release and the project may pin an older one. If a prop you read about is not there, the installed types are the truth: `node_modules/pxd/dist/components/<name>/index.d.vue.ts`, or the matching file under `node_modules/pxd/dist/composables/`.
