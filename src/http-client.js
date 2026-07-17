/**
 * [INPUT]: 依赖 Undici、代理环境变量与 macOS 系统钥匙串或 OUTBOUND_CA_FILE
 * [OUTPUT]: 对外提供 outboundFetch，为第三方 API 提供可信的代理感知请求
 * [POS]: src 的统一出站 HTTP 基础设施，避免业务模块各自处理代理与证书
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fetch as undiciFetch, ProxyAgent } from "undici";

const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || "";
const customCa = proxyUrl ? loadCustomCa() : undefined;
const tls = customCa ? { ca: customCa } : undefined;
const dispatcher = proxyUrl ? new ProxyAgent({ uri: proxyUrl, proxyTls: tls, requestTls: tls }) : undefined;

export const hasOutboundProxy = Boolean(dispatcher);

export function outboundFetch(url, options = {}) {
  return undiciFetch(url, dispatcher ? { ...options, dispatcher } : options);
}

function loadCustomCa() {
  if (process.env.OUTBOUND_CA_FILE) return readFileSync(process.env.OUTBOUND_CA_FILE, "utf8");
  if (process.platform !== "darwin") return undefined;
  const keychains = [join(homedir(), "Library/Keychains/login.keychain-db"), "/Library/Keychains/System.keychain", "/System/Library/Keychains/SystemRootCertificates.keychain"];
  try { return keychains.map(exportKeychain).join("\n"); }
  catch { return undefined; }
}

function exportKeychain(path) {
  return execFileSync("/usr/bin/security", ["find-certificate", "-a", "-p", path], { encoding: "utf8", maxBuffer: 20_000_000 });
}
