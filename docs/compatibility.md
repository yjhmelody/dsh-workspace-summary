# 兼容性

| 项目 | 版本 / 要求 |
| --- | --- |
| DSH | `0.2.2-rc.5`（Desktop / Web 客户端） |
| 宿主平台 | `dsh.client.platform: web` |
| Node.js | `>=24.9.0`；仓库开发使用 `24.15.0` |
| pnpm | `11.28.5`（`packageManager` 固定） |
| React | `18.3.1`（由 DSH 宿主提供，不随插件安装） |
| TypeScript | `7.0.2`（构建时） |
| tsdown | `0.23.8` |
| Vitest | `5.1.2` |
| CSS | Lightning CSS `1.33.0`，构建为 CSS Modules |

## 安装

发布到 npm 后，按宿主 profile 安装：

```bash
# Desktop
dsh plugin --profile desktop add dsh-workspace-summary@0.1.7

# Web
dsh plugin --profile web add dsh-workspace-summary@0.1.7
```

安装后重启 DSH。本地开发可以构建目录后，通过「插件 → 添加插件」选择本目录安装。

## 说明

- 插件是 Web 客户端 bundle；Host 半部只保留 inventory 条目，不注册服务。
- 运行时只依赖 DSH 浏览器模块表提供的 React 18；DSH Session/Workspace API 由 `inject` 提供。
- 统计使用 DSH `0.2.2-rc.5` 的 `sessionStats` 与 `tokenUsage` 投影；更早的 DSH 版本可能没有这些投影，此时只显示摘要字段。
