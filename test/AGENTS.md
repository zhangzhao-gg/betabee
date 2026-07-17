# test/
> L2 | 父级: ../AGENTS.md

成员清单
network-policy.test.js: 验证 URL 协议、私网识别与域名解析安全边界。
fetch-page.test.js: 使用本地替身验证浏览器请求画像、HTML 提取、空壳诊断、重定向和响应限制。
analysis-store.test.js: 验证任务状态演进、序列化与容量淘汰。
deepseek-analyzer.test.js: 使用 API 替身验证 DeepSeek 请求契约、JSON 解析与错误映射。

依赖边界
测试使用 Node 内置 `node:test`，不得依赖真实 DeepSeek Key 或外部网络。

[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
