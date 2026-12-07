# Arcade

浏览器即点即玩的精品小游戏街机厅。主站提供大厅、游戏库、容器、账号、存档与排行榜；每款游戏运行在隔离 iframe 中，通过 Bridge 协议与主站通信。

## 文档

- [游戏厅实现清单](./游戏厅实现清单.md)：需求、里程碑、验收标准、风险
- [游戏接入规范](./game-integration-spec.md)：消息协议、输入、存档、排行榜、容器权限

## 快速开始

```bash
npm install
npm run dev        # 主站 http://localhost:5173
npm run dev:game   # 样板游戏 http://localhost:5174
```

## 常用命令

```bash
npm run check      # lint + typecheck + test + build，提交前必须通过
npm run test       # 单测
npm run lint       # ESLint
npm run typecheck  # 全仓类型检查
npm run build      # 构建所有 app
```

## 目录

```
apps/
  web/            主站
  game-demo/      样板游戏
packages/
  shared/         共享类型与常量
  bridge/         postMessage 协议
  input/          输入抽象
```

工程约定见 [AGENTS.md](./AGENTS.md)。
