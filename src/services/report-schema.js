/**
 * [INPUT]: 依赖 BetaBee PRD 定义的产品理解、用户反馈与聚合报告字段
 * [OUTPUT]: 对外提供 REPORT_SCHEMA 与 validateReport
 * [POS]: services 的报告契约单一真相源，同时约束模型输出与 HTTP 响应
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

const stringArray = { type: "array", items: { type: "string" } };

export const REPORT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["product", "clarityScore", "summary", "personas", "strengths", "confusions", "dropoffReasons", "missingInformation", "priorities"],
  properties: {
    product: { type: "object", additionalProperties: false, required: ["name", "category", "oneLiner", "targetAudience", "primaryAction"], properties: { name: { type: "string" }, category: { type: "string" }, oneLiner: { type: "string" }, targetAudience: stringArray, primaryAction: { type: "string" } } },
    clarityScore: { type: "integer", minimum: 0, maximum: 100 },
    summary: { type: "string" },
    personas: { type: "array", minItems: 6, maxItems: 6, items: { type: "object", additionalProperties: false, required: ["id", "name", "type", "identity", "need", "experience", "focus", "expectation", "concern", "understanding", "problemFit", "interest", "confusion", "continueIntent", "signupIntent", "payIntent", "quote", "suggestion"], properties: { id: { type: "string" }, name: { type: "string" }, type: { type: "string" }, identity: { type: "string" }, need: { type: "string" }, experience: { type: "string" }, focus: { type: "string" }, expectation: { type: "string" }, concern: { type: "string" }, understanding: { type: "string" }, problemFit: { type: "string" }, interest: { type: "string" }, confusion: { type: "string" }, continueIntent: { type: "string", enum: ["yes", "maybe", "no"] }, signupIntent: { type: "string", enum: ["yes", "maybe", "no"] }, payIntent: { type: "string", enum: ["yes", "maybe", "no"] }, quote: { type: "string" }, suggestion: { type: "string" } } } },
    strengths: stringArray,
    confusions: stringArray,
    dropoffReasons: stringArray,
    missingInformation: stringArray,
    priorities: { type: "array", minItems: 3, maxItems: 5, items: { type: "object", additionalProperties: false, required: ["title", "reason", "action", "impact"], properties: { title: { type: "string" }, reason: { type: "string" }, action: { type: "string" }, impact: { type: "string", enum: ["high", "medium", "low"] } } } }
  }
};

export function validateReport(report) {
  const required = REPORT_SCHEMA.required;
  if (!report || typeof report !== "object" || required.some((key) => !(key in report))) throw new Error("分析结果缺少必要字段");
  if (!Array.isArray(report.personas) || report.personas.length !== 6) throw new Error("分析结果必须包含 6 个用户画像");
  if (!Array.isArray(report.priorities) || report.priorities.length < 3) throw new Error("分析结果缺少优先建议");
  return report;
}
