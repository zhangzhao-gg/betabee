# src/
> L2 | 父级: ../AGENTS.md

成员清单
server.js: HTTP 应用入口，定义静态资源、健康检查与分析任务 API。
config.js: 环境配置解析器，集中管理端口、模型、抓取限制与 Demo 开关。
http-client.js: 统一出站 HTTPS 客户端，在代理环境中提供可信连接并保持错误边界。
services/: 外部网页与模型能力边界，负责安全抓取和报告生成。
store/: 进程内任务状态源，维护分析生命周期与过期清理。

依赖边界
`server.js` 只编排配置、服务与存储；业务细节必须停留在 `services/`，DeepSeek 密钥只从服务端环境读取，任务状态只由 `store/` 修改。

[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
