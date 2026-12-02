# Changelog

> 版本号从 2.0.0 重置为 0.1.x，作为新的 TypeScript 实现基线；此前的 1.0.0 / 2.0.0 为内部迭代，不对外发布。

## 0.1.0

- 首个 TypeScript + tsdown 发布版本，包名为 `@local/dsh-workspace-context-digest`。
- 左侧栏新增「上下文总结」入口，汇总一个工作区里所有会话的上下文。
- 每个会话展示最近需求、最近进展、用户/助手消息数、工具调用和涉及的工作区文件。
- 支持生成/停止、单会话读取与重试、打开会话、复制 Markdown、带到新会话。
- 切换工作区时保留已读结果；归档会话、子智能体会话和空白会话会被跳过。
- 中英文界面、插件图标和详情页预览。
- 工具链：TypeScript 7、tsdown 0.23、Vitest 5、oxlint、Lightning CSS、Node 24.15（`.nvmrc`）。
- 增加 `pnpm check`（typecheck + lint + test + build）和 GitHub Actions CI。
