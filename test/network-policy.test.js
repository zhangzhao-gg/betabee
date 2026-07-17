/**
 * [INPUT]: 依赖 node:test 与 services/network-policy 的纯策略接口
 * [OUTPUT]: 验证协议、凭证、私网地址和公共域名解析行为
 * [POS]: test 的网络边界回归测试，阻止 SSRF 防线被后续改动削弱
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import test from "node:test";
import assert from "node:assert/strict";
import { isPrivateAddress, pinnedLookup, resolvePublicUrl } from "../src/services/network-policy.js";

test("识别常见私网与保留地址", () => {
  for (const address of ["127.0.0.1", "10.0.0.8", "172.16.0.1", "192.168.1.2", "169.254.169.254", "::1", "fd00::1", "2001:db8::1"]) assert.equal(isPrivateAddress(address), true, address);
  assert.equal(isPrivateAddress("93.184.216.34"), false);
  assert.equal(isPrivateAddress("2606:2800:220:1:248:1893:25c8:1946"), false);
});

test("拒绝非网页协议和 URL 凭证", async () => {
  const lookup = async () => [{ address: "93.184.216.34", family: 4 }];
  await assert.rejects(resolvePublicUrl("file:///etc/passwd", lookup), { code: "UNSUPPORTED_PROTOCOL" });
  await assert.rejects(resolvePublicUrl("https://user:pass@example.com", lookup), { code: "URL_CREDENTIALS" });
});

test("接受无协议公共域名并补全 HTTPS", async () => {
  const lookup = async () => [{ address: "93.184.216.34", family: 4 }];
  const result = await resolvePublicUrl("example.com/path", lookup);
  assert.equal(result.url.href, "https://example.com/path");
  assert.equal(result.address, "93.184.216.34");
});

test("任一解析结果落入私网时整体拒绝", async () => {
  const lookup = async () => [{ address: "93.184.216.34", family: 4 }, { address: "127.0.0.1", family: 4 }];
  await assert.rejects(resolvePublicUrl("https://example.com", lookup), { code: "PRIVATE_ADDRESS" });
});

test("固定地址 lookup 同时兼容 Node 单地址与 all 模式", async () => {
  const lookup = pinnedLookup({ address: "93.184.216.34", family: 4 });
  await new Promise((resolve) => lookup("example.com", {}, (_error, address, family) => {
    assert.equal(address, "93.184.216.34");
    assert.equal(family, 4);
    resolve();
  }));
  await new Promise((resolve) => lookup("example.com", { all: true }, (_error, addresses) => {
    assert.deepEqual(addresses, [{ address: "93.184.216.34", family: 4 }]);
    resolve();
  }));
});
