/**
 * [INPUT]: 依赖 network-policy 的公共地址校验、node:http(s) 与 Cheerio
 * [OUTPUT]: 对外提供 BROWSER_HEADERS 与 fetchPage，将公开 HTML 压缩为可分析的页面事实
 * [POS]: services 的网页采集器，只读取页面现有内容且不执行任何交互
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import http from "node:http";
import https from "node:https";
import * as cheerio from "cheerio";
import { hasOutboundProxy, outboundFetch } from "../http-client.js";
import { PublicError, pinnedLookup, resolvePublicUrl } from "./network-policy.js";

const clean = (value = "") => value.replace(/\s+/g, " ").trim();
const unique = (items) => [...new Set(items.map(clean).filter(Boolean))];

export const BROWSER_HEADERS = Object.freeze({
  "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "accept-language": "zh-CN,zh;q=0.9,en;q=0.8",
  "accept-encoding": "identity",
  "upgrade-insecure-requests": "1"
});

function requestHtml(target, limits) {
  if (hasOutboundProxy) return requestHtmlThroughProxy(target, limits);
  const transport = target.url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const request = transport.get(target.url, {
      headers: BROWSER_HEADERS,
      lookup: pinnedLookup(target)
    }, (response) => collectResponse(response, limits, resolve, reject));
    request.setTimeout(limits.timeoutMs, () => request.destroy(new PublicError("FETCH_TIMEOUT", "网页响应超时，请稍后重试", 504)));
    request.on("error", (error) => reject(error instanceof PublicError ? error : new PublicError("FETCH_FAILED", "无法读取这个网页", 422)));
  });
}

async function requestHtmlThroughProxy(target, limits) {
  let response;
  try { response = await outboundFetch(target.url, { redirect: "manual", signal: AbortSignal.timeout(limits.timeoutMs), headers: BROWSER_HEADERS }); }
  catch (error) {
    if (error.name === "TimeoutError") throw new PublicError("FETCH_TIMEOUT", "网页响应超时，请稍后重试", 504);
    throw new PublicError("FETCH_FAILED", "无法读取这个网页", 422);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limits.maxBytes) throw new PublicError("PAGE_TOO_LARGE", "网页内容过大，暂时无法分析", 413);
    chunks.push(Buffer.from(chunk));
  }
  return { status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.concat(chunks).toString("utf8") };
}

function collectResponse(response, limits, resolve, reject) {
  const chunks = [];
  let size = 0;
  response.on("data", (chunk) => {
    size += chunk.length;
    if (size > limits.maxBytes) response.destroy(new PublicError("PAGE_TOO_LARGE", "网页内容过大，暂时无法分析", 413));
    else chunks.push(chunk);
  });
  response.on("end", () => resolve({ status: response.statusCode || 0, headers: response.headers, body: Buffer.concat(chunks).toString("utf8") }));
  response.on("error", reject);
}

function extractPage(html, url, maxChars) {
  const $ = cheerio.load(html);
  $("script,style,noscript,svg,canvas,template").remove();
  const pick = (selector, limit = 30) => unique($(selector).map((_index, node) => $(node).text()).get()).slice(0, limit);
  const title = clean($("title").first().text() || $("h1").first().text() || url.hostname);
  const description = clean($("meta[name=description]").attr("content") || $("meta[property='og:description']").attr("content") || "");
  const facts = { headings: pick("h1,h2,h3", 40), navigation: pick("nav a,header a", 30), actions: pick("button,a[role=button],input[type=submit]", 30), prices: pick("[class*=price],[id*=price]", 20), faq: pick("details, [class*=faq], [id*=faq]", 20) };
  const text = clean($("body").text()).slice(0, maxChars);
  return { url: url.href, hostname: url.hostname, title, description, language: $("html").attr("lang") || "unknown", text, ...facts };
}

export async function fetchPage(input, options, depth = 0) {
  if (depth > options.maxRedirects) throw new PublicError("TOO_MANY_REDIRECTS", "网页重定向次数过多", 422);
  const target = await resolvePublicUrl(input, options.lookup);
  const requester = options.request || requestHtml;
  const response = await requester(target, { timeoutMs: options.timeoutMs, maxBytes: options.maxBytes });
  if (response.status >= 300 && response.status < 400 && response.headers.location) return fetchPage(new URL(response.headers.location, target.url).href, options, depth + 1);
  if (response.status < 200 || response.status >= 300) throw new PublicError("HTTP_ERROR", `目标网页返回了 ${response.status} 状态`, 422);
  const type = String(response.headers["content-type"] || "").toLowerCase();
  if (type && !type.includes("text/html") && !type.includes("xhtml")) throw new PublicError("NOT_HTML", "这个地址不是可分析的 HTML 页面", 422);
  const page = extractPage(response.body, target.url, options.maxChars);
  if (page.text.length < 80) throw new PublicError("EMPTY_PAGE", `网页返回了 ${Buffer.byteLength(response.body)} 字节 HTML，但可分析正文只有 ${page.text.length} 个字符；目标站点可能返回了跳转页、登录页或反爬页面`, 422);
  return page;
}
