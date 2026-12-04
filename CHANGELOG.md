# Changelog

## Unreleased

- 增加 tag 触发的自动 npm 发布 workflow（`.github/workflows/release.yml`）：校验 tag 与 `package.json` 版本，运行 `pnpm check`，使用 `NPM_TOKEN` 和 provenance 发布。

> 版本号从 2.0.0 重置为 0.1.x，作为新的 TypeScript 实现基线；此前的 1.0.0 / 2.0.0 为内部迭代，不对外发布。

## 0.1.8

- 首字延迟（TTFT）在会话卡片和工作区统计中精确到 0.01s（例如 `1.05s`），不再只保留一位小数。

## 0.1.7

- 发布元数据指向 GitHub `yjhmelody/dsh-workspace-summary`：补充 `repository`、`homepage`、`bugs`、`author`，LICENSE 版权人改为 `yjhmelody`。

## 0.1.6

- 包改名为可发布的 `dsh-workspace-summary`，移除 `private`，补齐 MIT 许可证、关键词、发布文件清单和 `prepack`/`prepublishOnly`。
- 发布流程使用 `npm publish --access public`；`npm pack --dry-run` 可先检查 tarball。

## 0.1.5

- 会话卡片在「加载更早」之外新增「加载全部」：一次读完剩余所有更早事件，逐页合并并在卡片上显示进度；加载中按钮变为「停止加载」，可随时中止。
- 全部加载在同一个 retain 的 Session 内完成，避免多页重复计数；离开面板后仍会继续，插件卸载时中止。

## 0.1.4

- 明确依赖边界：本包没有 npm 运行时 `dependencies`；React 和 DSH Client API 由宿主提供，DSH API/类型包、React 和工具链留在 `devDependencies`。构建产物只 require React，统计包只用于 `import type`。

## 0.1.3

- 入口、页面标题和 Markdown 标题从「上下文总结」改为「工作区汇总」，更准确覆盖上下文摘要、会话统计和 Token 汇总；包名与内部 slot id 保持不变。

## 0.1.2

- 展示单会话「会话统计」与「Token 用量」：轮次、步骤、模型/工具耗时、TTFT、解码速度，以及未缓存输入/缓存读/缓存写/输出和缓存命中率。
- 工作区顶部新增汇总统计，覆盖数标注「统计来自 N/M 个会话」，缺失投影不估造。
- 打开页面后自动调用 `ctx.sessions.refreshProjections()` 读取 `sessionStats`/`tokenUsage`，无需先生成摘要；每会话只请求一次。
- 统计来自完整持久化日志的 Host 投影，分页/压缩/只打开最新窗口不会缩水；新增 `stats.ts` 与统计聚合测试。

## 0.1.1

- 用分页替代 8 页事件 / 8 个文件的硬上限：先读最新事件窗口，卡片「加载更早」逐页向上翻；文件不截断，卡片按 8 个一组展开，Markdown 包含全部已加载文件。
- 增加模块级 store：选中的工作区、已生成摘要、每个工作区的会话显示数量、文件展开状态、构建进度和「加载更早」状态在切换面板后保留。
- 批量构建与单会话读取不再因离开页面而中断；插件卸载时统一中止。停止提示显示已读/总数。
- 新增 `store.ts`、`build.ts`、`constants.ts`，并把较旧页合并抽成可测试的纯函数。

## 0.1.0

- 首个 TypeScript + tsdown 发布版本，包名为 `@local/dsh-workspace-context-digest`。
- 左侧栏新增「上下文总结」入口，汇总一个工作区里所有会话的上下文。
- 每个会话展示最近需求、最近进展、用户/助手消息数、工具调用和涉及的工作区文件。
- 支持生成/停止、单会话读取与重试、打开会话、复制 Markdown、带到新会话。
- 切换工作区时保留已读结果；归档会话、子智能体会话和空白会话会被跳过。
- 中英文界面、插件图标和详情页预览。
- 工具链：TypeScript 7、tsdown 0.23、Vitest 5、oxlint、Lightning CSS、Node 24.15（`.nvmrc`）。
- 增加 `pnpm check`（typecheck + lint + test + build）和 GitHub Actions CI。
