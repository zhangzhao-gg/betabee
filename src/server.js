/**
 * [INPUT]: 依赖 config、AnalysisStore、analysis-runner 与 public 静态资源
 * [OUTPUT]: 对外提供 BetaBee HTTP 服务及分析任务 REST API
 * [POS]: src 的组合根，只负责编排请求、任务生命周期与稳定错误响应
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { AnalysisStore } from "./store/analysis-store.js";
import { runAnalysis } from "./services/analysis-runner.js";
import { PublicError } from "./services/network-policy.js";

const publicDir = fileURLToPath(new URL("../public/", import.meta.url));
const store = new AnalysisStore({ maxJobs: config.maxJobs, ttlMs: config.jobTtlMs });
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml" };

const sendJson = (response, status, body) => {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  response.end(JSON.stringify(body));
};

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16_384) throw new PublicError("BODY_TOO_LARGE", "提交内容过大", 413);
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new PublicError("INVALID_JSON", "请求内容不是有效 JSON"); }
}

function validateInput(body) {
  const input = { url: String(body.url || "").trim(), productName: String(body.productName || "").trim().slice(0, 100), targetAudience: String(body.targetAudience || "").trim().slice(0, 300), feedbackFocus: String(body.feedbackFocus || "").trim().slice(0, 300) };
  if (!input.url || input.url.length > 2048) throw new PublicError("INVALID_URL", "请输入有效的产品网址");
  return input;
}

async function startJob(request, response) {
  const input = validateInput(await readJson(request));
  const job = store.create(input);
  sendJson(response, 202, { job });
  runAnalysis(input, config, (progress) => store.update(job.id, { status: "running", progress }))
    .then((result) => store.update(job.id, { status: "completed", progress: { stage: "completed", percent: 100, message: "分析完成" }, ...result }))
    .catch((error) => store.update(job.id, { status: "failed", error: normalizeError(error), progress: { stage: "failed", percent: 100, message: "分析未完成" } }));
}

function normalizeError(error) {
  if (error instanceof PublicError) return { code: error.code, message: error.message, status: error.status };
  console.error(error);
  return { code: "INTERNAL_ERROR", message: "分析过程中出现未知错误，请重试", status: 500 };
}

function getJob(response, id) {
  const job = store.get(id);
  if (!job) return sendJson(response, 404, { error: { code: "NOT_FOUND", message: "分析任务不存在或已过期" } });
  sendJson(response, 200, { job });
}

async function serveStatic(response, pathname) {
  const file = pathname === "/" ? "index.html" : pathname.slice(1);
  const safeFiles = new Set(["index.html", "styles.css", "app.js"]);
  const target = safeFiles.has(file) ? file : "index.html";
  try {
    const content = await readFile(join(publicDir, target));
    response.writeHead(200, { "content-type": types[extname(target)] || "application/octet-stream", "x-content-type-options": "nosniff" });
    response.end(content);
  } catch { sendJson(response, 404, { error: { code: "NOT_FOUND", message: "页面不存在" } }); }
}

async function route(request, response) {
  const url = new URL(request.url, "http://localhost");
  if (request.method === "GET" && url.pathname === "/api/health") return sendJson(response, 200, { ok: true, mode: config.demoMode || !config.deepseekApiKey ? "demo" : "ai", provider: "deepseek", model: config.deepseekApiKey ? config.deepseekModel : null });
  if (request.method === "POST" && url.pathname === "/api/analyses") return startJob(request, response);
  const match = request.method === "GET" && url.pathname.match(/^\/api\/analyses\/([a-f\d-]+)$/i);
  if (match) return getJob(response, match[1]);
  if (url.pathname.startsWith("/api/")) return sendJson(response, 404, { error: { code: "NOT_FOUND", message: "接口不存在" } });
  if (request.method !== "GET" && request.method !== "HEAD") return sendJson(response, 405, { error: { code: "METHOD_NOT_ALLOWED", message: "请求方法不支持" } });
  return serveStatic(response, url.pathname);
}

export function createServer() {
  return http.createServer((request, response) => route(request, response).catch((error) => {
    const normalized = normalizeError(error);
    sendJson(response, normalized.status, { error: normalized });
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createServer().listen(config.port, config.host, () => console.log(`BetaBee running at http://${config.host}:${config.port} (${config.demoMode || !config.deepseekApiKey ? "demo" : "deepseek"} mode)`));
}
