# services/
> L2 | 父级: ../AGENTS.md

成员清单
network-policy.js: URL 与解析地址安全策略，拒绝非 HTTP(S)、私网和保留地址。
fetch-page.js: 以统一桌面浏览器请求画像受控抓取公开 HTML，处理重定向、大小限制、空壳诊断与正文提取。
report-schema.js: 分析报告 JSON Schema 与运行时结构校验的单一真相源。
prompt.js: 将页面事实与用户上下文压缩为严格、可追溯的模型任务。
deepseek-analyzer.js: 调用 DeepSeek V4 Flash Chat Completions API 并解析 JSON 报告。
demo-analyzer.js: 无 Key 时基于页面事实生成明确标注的可演示报告。
analysis-runner.js: 编排抓取、阶段进度与 AI/Demo 分析选择。

依赖边界
服务之间单向流动：network-policy → fetch-page → analysis-runner → analyzer；报告结构统一服从 report-schema。

[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
