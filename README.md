# DSH 工作区汇总

<p align="center">
  <img src="docs/preview.svg" alt="DSH 工作区汇总：会话摘要、会话统计与 Token 用量" width="1000" />
</p>

<p align="center"><strong>把工作区里的会话，压缩成一页可复查的汇总。</strong></p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-workspace-summary"><img src="https://img.shields.io/badge/npm-0.1.8%20%E5%BE%85%E5%8F%91%E5%B8%83-247C78?logo=npm&amp;logoColor=white" alt="npm 0.1.8 待发布" /></a>
  <a href="docs/compatibility.md"><img src="https://img.shields.io/badge/DSH-0.2.2--rc.5%20Web-153B3C?logo=deepseek&amp;logoColor=white" alt="DSH 0.2.2-rc.5 Web" /></a>
  <a href="https://github.com/yjhmelody/dsh-workspace-summary/actions/workflows/ci.yml"><img src="https://github.com/yjhmelody/dsh-workspace-summary/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-EAB45C" alt="MIT" /></a>
  <a href="docs/compatibility.md"><img src="https://img.shields.io/badge/Node-%3E%3D24.9-339933?logo=nodedotjs&amp;logoColor=white" alt="Node.js >=24.9" /></a>
  <a href="docs/compatibility.md"><img src="https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript 7" /></a>
  <a href="docs/compatibility.md"><img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&amp;logoColor=white" alt="React 18" /></a>
  <a href="https://github.com/yjhmelody/dsh-workspace-summary"><img src="https://img.shields.io/badge/GitHub-yjhmelody%2Fdsh--workspace--summary-181717?logo=github&amp;logoColor=white" alt="GitHub" /></a>
</p>

<p align="center">
  <a href="#功能">功能</a> ·
  <a href="#安装">安装</a> ·
  <a href="#使用">使用</a> ·
  <a href="#会话统计与-token-用量">统计</a> ·
  <a href="docs/compatibility.md">兼容性</a> ·
  <a href="CHANGELOG.md">更新记录</a> ·
  <a href="README.en.md">English</a>
</p>

一个 DSH Web 客户端插件：在左侧栏增加「工作区汇总」入口，把一个工作区里所有会话的上下文压缩成一页可复查的摘要，并汇总会话统计与 Token 用量。

每个会话提取最近需求、最近进展、用户/助手消息数、工具调用和涉及的工作区文件，并展示整会话的「会话统计」与「Token 用量」；工作区顶部再汇总这些数字。所有内容都在浏览器内从 Session 事件窗口和 Host 投影本地读取，不调用模型、不落盘、无需配置。

包名 `dsh-workspace-summary` · 仓库 [yjhmelody/dsh-workspace-summary](https://github.com/yjhmelody/dsh-workspace-summary) · 界面语言：简体中文 / English。

## 功能

- **会话摘要**：最近需求、最近进展、消息与工具调用、工具错误、涉及文件。
- **完整历史，不设硬上限**：先读最新事件窗口；可以「加载更早」一页页翻，也可以「加载全部」一次读完并中途停止。
- **会话统计**：轮次、步骤、模型耗时、工具耗时、首字延迟（TTFT）、解码速度。
- **Token 用量**：未缓存输入、缓存读、缓存写、输出和缓存命中率。
- **工作区汇总**：把有统计数据的会话相加，并在右上角标明「统计来自 N/M 个会话」。
- **状态保留**：选中的工作区、已生成摘要、文件展开状态和加载进度在插件生命周期内保留。
- **本地无模型**：只读取 Session 事件窗口和 Host 投影，不调用模型；`session-stats` / `token-meter` 只用于类型。
- **可发布**：MIT 许可证，npm 包名 `dsh-workspace-summary`，带 `prepack` / `prepublishOnly` 发布检查。

## 使用


1. 点击左侧栏「工作区汇总」（在会话浏览区上方）。
2. 在顶部选择一个工作区。
3. 点击「生成汇总」。会话会按顺序读取，读取过程中可点「停止」。
4. 完成后可以：
   - 点「复制 Markdown」复制整份摘要；
   - 点「带到新会话」把摘要作为提示词放进该工作区的新会话草稿；
   - 在卡片上点「打开会话」跳转到对应会话，或点「重新生成 / 重试」单独读取该会话；
   - 点「加载更早」逐页读取该会话更早的事件；
   - 点「加载全部」一次读完该会话剩余的全部更早事件，加载中可点「停止加载」中止；
   - 文件较多时用「再显示 N 个文件」/「收起文件」翻页。

工作区顶部会显示「工作区统计」：Token 用量、缓存命中、轮次/步骤、模型/工具耗时、首字延迟和解码速度。每张会话卡片也会显示同一组单会话统计；统计在打开页面后自动加载，不依赖是否已经生成摘要。

读取过的会话卡片会显示最近需求、最近进展、消息统计、事件数、工具和文件。如果会话在读取后又有新活动，会显示「有新活动」标记。选中的工作区、已生成的摘要、文件展开状态和分页位置会在插件保持加载时一直保留，切换面板再回来不会丢。

## 读取与跳过

- 每次生成先读取所选工作区中非空白会话的**最新事件窗口**；卡片上的「加载更早」逐页向上翻，或「加载全部」一次读完剩余历史，不再有 8 页硬上限。
- 跳过已归档会话、子智能体会话和临时空白会话。
- 只提取可读文本和工具元数据：最近一条人类需求、最近一条助手文本、用户/助手消息数、事件数、工具调用、工具错误，以及涉及的工作区相对路径文件。文件列表不截断，卡片按 8 个一组展开，Markdown 复制包含全部已加载文件。
- 会话工作目录之外的绝对路径视为共享工具或文档，不计入「涉及文件」。
- 不读取附件内容、密钥或文件本身。

## 会话统计与 Token 用量

- 数据来自 Host 的 `sessionStats` 和 `tokenUsage` 投影，覆盖完整持久化日志；分页、压缩或只打开最新窗口都不会让数字缩水。
- 单会话统计：轮次、步骤、模型耗时、工具耗时、首字延迟（TTFT，精确到 0.01s）和解码速度。
- Token 用量：未缓存输入 + 缓存读 + 缓存写 + 输出；缓存命中率按提示侧三个桶计算。
- 工作区统计把有数据的会话相加，右上角标明「统计来自 N/M 个会话」；覆盖不到的会话不会被估造。
- 页面打开后会通过 `ctx.sessions.refreshProjections()` 读取列表里还没有完整统计的会话；已有投影会直接复用，不重复请求。
- `sessionStats` 不在 Session 列表摘要里，因此需要一次投影读取；`tokenUsage` 通常已随摘要到达。两者都不可用时，卡片只显示摘要数据。

## 依赖划分

- **运行时**：React 18 和 DSH Client API 都由宿主提供；本包没有 npm `dependencies`，也没有 `peerDependencies`。
- **devDependencies**：DSH API/类型包、React 类型、TypeScript/tsdown/Vitest/oxlint/Lightning CSS 等，只用于本地构建与测试。
- `lib/client.js` 运行时只 `require` `react` 和 `react/jsx-runtime`；`session-stats`、`token-meter` 等统计包只用于 `import type`，编译后不会留下运行时导入。
- 为什么没有 `dependencies`：编译后的 client 是宿主 bundle，不是独立 React 应用；把 React/DSH 包放进去会重复安装或约束宿主单例版本。

## 安装

> 包名为 `dsh-workspace-summary`。旧版 `@local/dsh-workspace-context-digest` 已停止更新；请按本节重新安装。

发布后可以直接从 npm 安装，不需要本地构建。按宿主 profile 选择：

```sh
# Desktop
dsh plugin --profile desktop add dsh-workspace-summary@0.1.8

# Web
dsh plugin --profile web add dsh-workspace-summary@0.1.8
```

安装后重启 DSH。也可以在「插件 → 添加插件」中直接输入包名。

本地开发时先构建，再安装目录：

```sh
pnpm install
pnpm build
```

- 在「插件 → 添加插件」中选择本目录；
- 或调用 plugin manager 的 `install_bundle`，target 传本目录。

`pnpm build` 会产出：

- `lib/index.js`：Host 半部（ESM）；
- `lib/client.js`：浏览器半部（CJS，带 `window.__ModuleLoader__` 包装）。

`lib/` 是构建产物，已在 `.gitignore` 中忽略。新 clone 的仓库必须先 `pnpm install && pnpm build` 再安装。React 和 `react/jsx-runtime` 不打包，运行时由 DSH 浏览器模块表提供。

## 更新与卸载

安装与宿主匹配的版本后重启 DSH：

```sh
dsh plugin --profile desktop add dsh-workspace-summary@0.1.8
```

卸载：

```sh
dsh plugin --profile desktop remove dsh-workspace-summary
```

Web 用户将 `desktop` 换成 `web`。插件不写持久化数据；已生成的摘要和页面状态只存在于当前插件实例内。

## 发布

仓库带 [`.github/workflows/release.yml`](.github/workflows/release.yml)：推送与 `package.json` 版本一致的 `v*` tag 时，自动执行 `pnpm check`，并用 provenance 发布到 npm。

首次配置：

1. 在 npm 创建 **Granular Access Token**：权限 Read and write，勾选 **Bypass 2FA**，范围包含 `dsh-workspace-summary`，设置较短有效期。
2. 写入仓库 secret：
   ```bash
   gh secret set NPM_TOKEN --repo yjhmelody/dsh-workspace-summary
   ```
3. 更新版本、打同名 tag 并推送：
   ```bash
   npm version patch --no-git-tag-version
   VERSION=$(node -p "require('./package.json').version")
   git add package.json
   git commit -m "Release v$VERSION"
   git tag "v$VERSION"
   git push origin main --tags
   ```
4. 打开 Actions 的 **Release** 运行；成功后验证：
   ```bash
   npm view dsh-workspace-summary version
   ```

未配置 `NPM_TOKEN` 时 Release 会失败；tag 与 `package.json` 版本不一致会在发布前被拦下。

手动发布（本机已登录且有 2FA）：

```sh
npm login
npm publish --access public
```

`prepublishOnly` 会先运行 `npm run check`（类型、lint、测试、构建），`prepack` 会保证 tarball 内含 `lib/`；可用 `npm pack --dry-run` 检查发布内容。当前包名为 `dsh-workspace-summary`，首次发布前请确认 npm 账号拥有该名称。

## 开发

### Node 版本

仓库用 [`.nvmrc`](.nvmrc) 固定 Node `24.15.0`（满足 `package.json` 的 `engines >=24.9.0`）：

```sh
nvm install
nvm use
node -v   # v24.15.0
```

首次进入目录时，zsh 的 nvm 自动加载逻辑也会读取 `.nvmrc`。

```sh
pnpm typecheck   # tsc --noEmit
pnpm lint        # oxlint --deny-warnings src tests
pnpm test        # vitest run
pnpm build       # tsdown
pnpm check       # typecheck + lint + test + build
```

仓库包含 `.github/workflows/ci.yml`，在 push / pull request 时运行 `pnpm install --frozen-lockfile` 和 `pnpm check`。

修改后需要重新构建，并在「插件」里禁用/启用本插件，或刷新页面，才能加载新的 client bundle。重载插件会清空页面里已生成的摘要。

### 目录结构

| 路径 | 说明 |
| --- | --- |
| `src/host/index.ts` | Host 半部：不注册服务，只保留插件库存条目 |
| `src/client/index.tsx` | 浏览器入口：字典、样式、`main` 与 `sidebar.panellist` 注册 |
| `src/client/DigestPage.tsx` | 页面状态机：选工作区、生成/停止、单会话读取、复制/带到新会话 |
| `src/client/SessionCard.tsx` | 单个会话卡片、文件翻页与「加载更早」 |
| `src/client/extract.ts` | 纯事件折叠、较旧页合并、路径归一化、预览清理，以及会话读取 |
| `src/client/stats.ts` | 整会话统计/Token 投影的聚合、缓存命中、格式化 |
| `src/client/markdown.ts` | 可复制的 Markdown 摘要 |
| `src/client/locales.ts` | 类型化的中英文字典 |
| `src/client/digest.module.css` | 面板样式（CSS Modules） |
| `src/client/style-lifecycle.ts` | 插件样式标签的创建与卸载清理 |
| `src/client/store.ts` | 插件生命周期内的选择、摘要、文件展开和构建进度 |
| `src/client/build.ts` | 跨面板存活的批量构建控制器 |
| `src/client/constants.ts` | 批量大小与文件每页数量 |
| `tests/` | Vitest：事件折叠、路径处理、预览文本、Markdown、统计聚合 |
| `tsdown.config.ts` | Host ESM 构建 + 带 loader 包装的 Client CJS 构建 |
| `lib/` | 生成产物（已忽略） |
| `.nvmrc` | 开发用 Node 版本（24.15.0） |
| `pnpm-workspace.yaml` | pnpm 的 minimum-release-age 例外配置 |

## 实现方式

浏览器半部是编译后的 client 包。`tsdown` 产出一个 CJS chunk，外层包装为：

```js
window.__ModuleLoader__.load({
  id: 'dsh-workspace-summary',
  factory: (require) => { ... return module.exports }
})
```

面板注册两个 slot：

- `sidebar.panellist`，id `workspace-context-digest`：左侧栏入口和图标；
- `main`，key `workspace-context-digest`：页面本体，接收标准的 `useWorkspaces`、`useSessions`、`useSessionStatus` hooks。

点击生成时，页面通过 `ctx.sessions.using()` 临时 retain 每个会话，先折叠当前最新事件窗口；点「加载更早」时再 `session.loadOlder()` 取一页更早事件并合并，读取完成后释放会话。统计由 `ctx.sessions.refreshProjections()` 读取 Host 投影，和事件窗口完全分开。选中的工作区、摘要、文件展开和构建进度保存在模块级 store 中，所以离开面板不会丢；插件重载或应用重启会重置。

## 说明与限制

- 摘要是**本地提取式**的，不是模型撰写的综述；需要自然语言重写时，用「带到新会话」交给 Agent。
- 入口位于「插件」「自动化任务」之后、会话浏览区之前。
- 页面跟随宿主主题 token、界面语言和侧栏宽度；关闭 bundle 会同时移除入口和面板。
- React 保持 18.x，与 DSH 浏览器运行时一致；本次只升级构建/测试工具链，不升级运行时框架。
- 更早事件按「加载更早」逐页加载，或用「加载全部」一次读完；未加载时卡片会提示，不会假装摘要已经完整。超长会话加载全部可能需要多次读取，加载中可停止。
- 页面状态只保存在当前插件实例内：切换面板/工作区不会丢，但插件重载或应用重启会重置。
- 工作区统计只汇总当前可见（未归档、非子智能体）会话，并按右上角标注的覆盖数展示；不会为缺失投影编造数字。
- 未做深色主题、窄屏和屏幕阅读器的专项回归；样式与布局沿用宿主 token 和响应式规则。

## 帮助与贡献

- [报告问题](https://github.com/yjhmelody/dsh-workspace-summary/issues)
- [兼容性](docs/compatibility.md)
- [更新记录](CHANGELOG.md)
- [English README](README.en.md)

## 相关文件

- [package.json](package.json)
- [tsdown.config.ts](tsdown.config.ts)
- [tests/extract.spec.ts](tests/extract.spec.ts)
- [tests/markdown.spec.ts](tests/markdown.spec.ts)
- [tests/stats.spec.ts](tests/stats.spec.ts)
- [LICENSE](LICENSE)
- [兼容性](docs/compatibility.md)
- [.nvmrc](.nvmrc)
- [CHANGELOG.md](CHANGELOG.md)

英文版：[README.en.md](README.en.md)

## License

MIT. See [LICENSE](LICENSE).
