/**
 * [INPUT]: 依赖 node:test 与 store/analysis-store 的公开方法
 * [OUTPUT]: 验证任务创建、不可变读取、更新、容量与过期淘汰
 * [POS]: test 的状态生命周期回归测试，保护异步报告任务的单一真相源
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import test from "node:test";
import assert from "node:assert/strict";
import { AnalysisStore } from "../src/store/analysis-store.js";

test("创建并推进分析任务", () => {
  const store = new AnalysisStore();
  const created = store.create({ url: "https://example.com" });
  assert.equal(created.status, "queued");
  store.update(created.id, { status: "running", progress: { stage: "fetching", percent: 14 } });
  assert.equal(store.get(created.id).progress.percent, 14);
});

test("读取结果是副本，外部不能篡改仓库", () => {
  const store = new AnalysisStore();
  const created = store.create({ url: "https://example.com" });
  created.status = "failed";
  assert.equal(store.get(created.id).status, "queued");
});

test("容量上限淘汰最旧任务", () => {
  const store = new AnalysisStore({ maxJobs: 2 });
  const first = store.create({ url: "https://one.example" });
  store.create({ url: "https://two.example" });
  store.create({ url: "https://three.example" });
  assert.equal(store.get(first.id), null);
});

test("过期清理删除陈旧任务", () => {
  const store = new AnalysisStore({ ttlMs: 10 });
  const created = store.create({ url: "https://example.com" });
  store.prune(Date.parse(created.updatedAt) + 11);
  assert.equal(store.get(created.id), null);
});
