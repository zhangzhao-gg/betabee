# public/
> L2 | 父级: ../AGENTS.md

成员清单
index.html: SPA 语义骨架，承载首页、提交、分析过程、报告和错误视图。
styles.css: BetaBee 视觉系统与响应式状态样式，复用蜂蜜黄、暖灰和墨黑品牌语言。
app.js: 浏览器状态机与 API 客户端，驱动任务创建、轮询、报告渲染和本地最近记录。

依赖边界
浏览器端只访问同源 `/api`；不得接触 OpenAI Key，也不直接抓取第三方网页。

[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
