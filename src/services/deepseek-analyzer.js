/**
 * [INPUT]: 依赖 DeepSeek Chat Completions API、report-schema 与安全分析提示词
 * [OUTPUT]: 对外提供 analyzeWithDeepSeek，返回经过结构校验的中文报告
 * [POS]: services 的真实 AI 适配器，密钥只停留在服务端
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { PublicError } from "./network-policy.js";
import { outboundFetch } from "../http-client.js";
import { buildAnalysisPrompt } from "./prompt.js";
import { REPORT_SCHEMA, validateReport } from "./report-schema.js";

function parseContent(payload) {
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("模型没有返回报告内容");
  const cleaned = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

export async function analyzeWithDeepSeek(page, input, { apiKey, model, fetchImpl = outboundFetch }) {
  const response = await fetchImpl("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: `你是 BetaBee 的合成用户研究负责人。只输出一个合法 JSON 对象，不要 Markdown。JSON 必须严格满足这个 Schema：${JSON.stringify(REPORT_SCHEMA)}` },
        { role: "user", content: buildAnalysisPrompt(page, input) }
      ],
      thinking: { type: "disabled" },
      response_format: { type: "json_object" },
      temperature: 0.3,
      max_tokens: 9000,
      stream: false
    })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new PublicError("AI_ERROR", payload.error?.message || "DeepSeek 分析暂时不可用", response.status === 429 ? 429 : 502);
  try { return validateReport(parseContent(payload)); }
  catch { throw new PublicError("AI_INVALID_OUTPUT", "DeepSeek 返回的报告结构不完整，请重试", 502); }
}
