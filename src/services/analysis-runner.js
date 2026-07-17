/**
 * [INPUT]: 依赖页面抓取器、DeepSeek/Demo 分析器与运行配置
 * [OUTPUT]: 对外提供 runAnalysis，按阶段回报进度并返回最终报告
 * [POS]: services 的用例编排器，是 HTTP 任务与底层能力之间的唯一桥梁
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { fetchPage } from "./fetch-page.js";
import { analyzeInDemo } from "./demo-analyzer.js";
import { analyzeWithDeepSeek } from "./deepseek-analyzer.js";

const stage = (name, percent, message) => ({ stage: name, percent, message });

export async function runAnalysis(input, config, onProgress = () => {}) {
  onProgress(stage("fetching", 14, "正在读取产品公开页面"));
  const page = await fetchPage(input.url, { timeoutMs: config.fetchTimeoutMs, maxBytes: config.maxHtmlBytes, maxChars: config.maxPageChars, maxRedirects: config.maxRedirects });
  onProgress(stage("understanding", 38, `正在理解 ${page.title}`));
  const isDemo = config.demoMode || !config.deepseekApiKey;
  onProgress(stage("personas", 62, "正在组建差异化 AI 用户群"));
  const report = isDemo ? analyzeInDemo(page, input) : await analyzeWithDeepSeek(page, input, { apiKey: config.deepseekApiKey, model: config.deepseekModel });
  onProgress(stage("aggregating", 88, "正在聚合共性问题与优先级"));
  return { report, source: { url: page.url, title: page.title, capturedCharacters: page.text.length }, mode: isDemo ? "demo" : "ai", model: isDemo ? null : config.deepseekModel };
}
