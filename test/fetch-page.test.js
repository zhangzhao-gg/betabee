/**
 * [INPUT]: 依赖 node:test 与 services/fetch-page 的可注入网络边界
 * [OUTPUT]: 验证 HTML 事实提取、相对重定向与非 HTML 拒绝
 * [POS]: test 的网页采集回归测试，不访问真实外部网络
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import test from "node:test";
import assert from "node:assert/strict";
import { BROWSER_HEADERS, fetchPage } from "../src/services/fetch-page.js";

const lookup = async () => [{ address: "93.184.216.34", family: 4 }];
const options = { lookup, timeoutMs: 50, maxBytes: 10_000, maxChars: 1_000, maxRedirects: 2 };

test("从 HTML 提取标题、描述、行动和净化正文", async () => {
  const body = `<!doctype html><html lang="zh"><head><title>蜂巢产品</title><meta name="description" content="帮助创作者理解用户"></head><body><nav><a>定价</a></nav><h1>第一批 AI 用户</h1><h2>更早发现问题</h2><button>开始分析</button><p>${"真实页面内容".repeat(20)}</p><script>不能出现</script></body></html>`;
  const page = await fetchPage("example.com", { ...options, request: async () => ({ status: 200, headers: { "content-type": "text/html" }, body }) });
  assert.equal(page.title, "蜂巢产品");
  assert.equal(page.description, "帮助创作者理解用户");
  assert.deepEqual(page.actions, ["开始分析"]);
  assert.equal(page.text.includes("不能出现"), false);
});

test("跟随相对重定向并重新执行安全解析", async () => {
  const calls = [];
  const request = async (target) => {
    calls.push(target.url.href);
    if (calls.length === 1) return { status: 302, headers: { location: "/home" }, body: "" };
    return { status: 200, headers: { "content-type": "text/html" }, body: `<h1>Final</h1><p>${"public content ".repeat(12)}</p>` };
  };
  const page = await fetchPage("https://example.com/start", { ...options, request });
  assert.deepEqual(calls, ["https://example.com/start", "https://example.com/home"]);
  assert.equal(page.url, "https://example.com/home");
});

test("拒绝非 HTML 内容", async () => {
  const request = async () => ({ status: 200, headers: { "content-type": "application/pdf" }, body: "fake pdf" });
  await assert.rejects(fetchPage("example.com", { ...options, request }), { code: "NOT_HTML" });
});

test("统一使用完整桌面浏览器请求画像", () => {
  assert.match(BROWSER_HEADERS["user-agent"], /Mozilla\/5\.0.*Chrome\//);
  assert.match(BROWSER_HEADERS.accept, /text\/html/);
  assert.match(BROWSER_HEADERS["accept-language"], /zh-CN/);
  assert.equal(BROWSER_HEADERS["accept-encoding"], "identity");
});

test("空壳页面错误包含原始与清洗后的体量", async () => {
  const body = '<html><head><script>location.replace("http://example.com")</script></head><body><noscript>redirect</noscript></body></html>';
  const request = async () => ({ status: 200, headers: { "content-type": "text/html" }, body });
  await assert.rejects(fetchPage("example.com", { ...options, request }), (error) => {
    assert.equal(error.code, "EMPTY_PAGE");
    assert.match(error.message, /字节 HTML/);
    assert.match(error.message, /0 个字符/);
    return true;
  });
});
