/**
 * [INPUT]: 依赖 node:test、DeepSeek 分析适配器与完整报告替身
 * [OUTPUT]: 验证模型请求参数、JSON 内容解析和上游错误转换
 * [POS]: test 的 AI 接口契约回归测试，完全隔离真实密钥与外部网络
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import test from "node:test";
import assert from "node:assert/strict";
import { analyzeWithDeepSeek } from "../src/services/deepseek-analyzer.js";
import { analyzeInDemo } from "../src/services/demo-analyzer.js";

const page = { url: "https://example.com", title: "Example", description: "A product", headings: ["Build"], navigation: [], actions: ["Start"], prices: [], faq: [], text: "Product content ".repeat(20) };
const input = { productName: "Example", targetAudience: "开发者", feedbackFocus: "定位" };
const report = analyzeInDemo(page, input);

test("使用 DeepSeek V4 Flash JSON Output 并解析报告", async () => {
  let requestBody;
  const fetchImpl = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(report) } }] }) };
  };
  const result = await analyzeWithDeepSeek(page, input, { apiKey: "test-key", model: "deepseek-v4-flash", fetchImpl });
  assert.equal(requestBody.model, "deepseek-v4-flash");
  assert.deepEqual(requestBody.response_format, { type: "json_object" });
  assert.deepEqual(requestBody.thinking, { type: "disabled" });
  assert.equal(result.personas.length, 6);
});

test("将 DeepSeek 上游错误转换为稳定错误码", async () => {
  const fetchImpl = async () => ({ ok: false, status: 401, json: async () => ({ error: { message: "invalid key" } }) });
  await assert.rejects(analyzeWithDeepSeek(page, input, { apiKey: "bad", model: "deepseek-v4-flash", fetchImpl }), { code: "AI_ERROR", status: 502 });
});
