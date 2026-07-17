/**
 * [INPUT]: 依赖根目录 .env 与 process.env 提供的运行时配置
 * [OUTPUT]: 对外提供不可变 config 对象与布尔值解析能力
 * [POS]: src 的配置单一真相源，被服务入口与分析编排器消费
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { loadEnvFile } from "node:process";

try { loadEnvFile(); } catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const toBoolean = (value) => String(value).toLowerCase() === "true";
const toInteger = (value, fallback) => Number.isInteger(Number(value)) ? Number(value) : fallback;

export const config = Object.freeze({
  port: toInteger(process.env.PORT, 3000),
  host: process.env.HOST?.trim() || "127.0.0.1",
  deepseekApiKey: process.env.DEEPSEEK_API_KEY?.trim() || "",
  deepseekModel: process.env.DEEPSEEK_MODEL?.trim() || "deepseek-v4-flash",
  demoMode: toBoolean(process.env.DEMO_MODE),
  fetchTimeoutMs: 12_000,
  maxHtmlBytes: 1_500_000,
  maxPageChars: 32_000,
  maxRedirects: 4,
  jobTtlMs: 60 * 60 * 1000,
  maxJobs: 100
});
