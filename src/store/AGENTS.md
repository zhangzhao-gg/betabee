# store/
> L2 | 父级: ../AGENTS.md

成员清单
analysis-store.js: 有界内存任务仓库，提供创建、更新、读取和过期清理。

依赖边界
该模块不执行抓取或分析，只维护任务状态；服务端是唯一调用者。

[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
