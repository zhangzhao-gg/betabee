/**
 * [INPUT]: 依赖 node:dns 与 node:net 解析用户提交的目标地址
 * [OUTPUT]: 对外提供 PublicError、isPrivateAddress 与 resolvePublicUrl
 * [POS]: services 的网络安全闸门，所有网页请求必须先经过此模块
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";

export class PublicError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = "PublicError";
    this.code = code;
    this.status = status;
  }
}

const ipv4Number = (address) => address.split(".").reduce((value, part) => (value << 8) + Number(part), 0) >>> 0;
const inV4Range = (value, base, bits) => (value >>> (32 - bits)) === (ipv4Number(base) >>> (32 - bits));

function isPrivateIpv4(address) {
  const value = ipv4Number(address);
  const ranges = [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4]];
  return ranges.some(([base, bits]) => inV4Range(value, base, bits));
}

function isPrivateIpv6(address) {
  const value = address.toLowerCase().split("%")[0];
  if (["::", "::1"].includes(value)) return true;
  if (value.startsWith("fc") || value.startsWith("fd") || /^fe[89ab]/.test(value)) return true;
  const mapped = value.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  return mapped ? isPrivateIpv4(mapped[1]) : value.startsWith("2001:db8:");
}

export function isPrivateAddress(address) {
  const family = isIP(address);
  if (family === 4) return isPrivateIpv4(address);
  if (family === 6) return isPrivateIpv6(address);
  return true;
}

function normalizeUrl(input) {
  const raw = String(input || "").trim();
  const withProtocol = /^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try { return new URL(withProtocol); } catch { throw new PublicError("INVALID_URL", "请输入有效的产品网址"); }
}

export async function resolvePublicUrl(input, lookup = dnsLookup) {
  const url = normalizeUrl(input);
  if (!/^https?:$/.test(url.protocol)) throw new PublicError("UNSUPPORTED_PROTOCOL", "仅支持 HTTP 或 HTTPS 网址");
  if (url.username || url.password) throw new PublicError("URL_CREDENTIALS", "网址不能包含账号或密码");
  let addresses;
  try { addresses = await lookup(url.hostname, { all: true, verbatim: true }); }
  catch { throw new PublicError("DNS_FAILED", "无法解析这个网址，请检查后重试", 422); }
  const publicAddress = addresses.find(({ address }) => !isPrivateAddress(address));
  if (!publicAddress || addresses.some(({ address }) => isPrivateAddress(address))) throw new PublicError("PRIVATE_ADDRESS", "不能分析本机、内网或保留网络地址");
  return { url, ...publicAddress };
}

export function pinnedLookup(target) {
  return (_hostname, options, callback) => {
    if (options?.all) return callback(null, [{ address: target.address, family: target.family }]);
    callback(null, target.address, target.family);
  };
}
