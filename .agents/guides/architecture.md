# Project Architecture

产品定位、目录结构、硬性规则见 `AGENTS.md` —— 这里只放 AGENTS.md 没有的事实，避免同一份内容两处维护。

## Toolchain

- **包管理**: pnpm，依赖版本集中在 `pnpm-workspace.yaml` 的 `catalog:`；不要在本文件抄版本号，它们会过期。
- **开发态**: `pnpm dev:lib` 走 `unbuild --stub`，此时 `dist` 是指向 `src` 的 symlink，内容不是构建产物。
- **构建**: `scripts/build-core.js` 调 mkdist（`src` → `dist`，`format: esm`、`declaration: true`、loaders 含 vue/postcss）。
- **工具链**: vite-plus 包住 Vite / Vitest / oxlint / oxfmt，库的配置全在根 `vite.config.ts`（文档站另有 `packages/docs/vite.config.ts`）；仓库没有 `eslint.config.*`、`vitest.config.*`、Prettier 配置。
- **文档源**: 页面 markdown 在根 `docs/{components,composables,guide}`，随 npm 包发布；`packages/docs` 的文档站通过 unplugin-vue-router 的多 `routesFolder`（`src/pages` 的 `.vue` + `../../docs` 的 `.md`）渲染它们。
- **文档站**: `packages/docs` 用 `vite-ssg build` 做 SSG（`dev` 仍是 `vp dev`），产物是每路由一个扁平 `*.html`。head 实例由 vite-ssg 创建并安装，页面只调 `useHead()`；`catalog` 里的 `@unhead/vue` 必须和 vite-ssg 的依赖同属一个大版本 —— 一旦分成两份实例，`useHead()` 就写不进 vite-ssg 渲染的 head，每页 title/description 会静默退化成首页的。
- **Vue**: peer `>=3.3.0`，开发态使用 3.x。
- **样式**: 入口 `src/styles/tw.css`（主题变量 + `@source`）；`src/styles/styles.css` 是发布时自动生成的文件，不要手动创建。

## TypeScript

- `tsconfig.json` 只做 project references：`app` / `node` / `test`。
- `tsconfig.app.json` — 继承 `@vue/tsconfig/tsconfig.dom.json`，收 `src/**`，开 `noUnusedLocals` / `noUnusedParameters`，`types: ["vite/client"]`。
- `tsconfig.node.json` — 构建与工具配置，`@tsconfig/node22` + `moduleResolution: Bundler`。
- `tsconfig.test.json` — 继承 app，收 `tests/**/*.test.ts`，`types: ["node"]`；DOM 由 happy-dom 在运行时提供，不是类型来源。
- 类型检查：`pnpm check:type` → `vp run typecheck`（`tsconfig.app.json`）+ `vp run typecheck:test`（`tsconfig.test.json`），两个任务都定义在 `vite.config.ts` 的 `run.tasks`。
- 没有 `vueCompilerOptions` / `strictTemplates` 配置。
- 库源码与测试都不用路径别名，一律相对路径（`../../src/components/...`）；`fmt` 的 internalPattern 只是排序分组，别据此写别名。

## Entry points

发布入口由 `package.json` → `exports` 唯一定义，不要在此复制清单：

- `.` 主入口、`./resolver` unplugin resolver、`./components` / `./composables` / `./locales` 分组 barrel
- `./components/*`、`./composables/*`、`./contexts/*`、`./locales/*`、`./utils/*` 逐项导入
- `./volar`、`./tw.css`、`./styles.css`

组件公开类型（含 `XxxProps` / `XxxEmits`）不占独立入口：`update-exports.js` 会在组件 barrel 里按 `export type * from './xxx/types'` 转发，用户从主入口 `import type { TreeOption } from 'pxd'` 即可。

## Key files

- `vite.config.ts` — 唯一配置点：`fmt` / `lint` / `test` / `run.tasks` / `staged`
- `scripts/update-exports.js` — barrel、docs 列表、`volar.d.ts` 的生成器
- `scripts/build-core.js`、`scripts/gen-css-files.js`、`scripts/lint/fmt-file-eol.js`
