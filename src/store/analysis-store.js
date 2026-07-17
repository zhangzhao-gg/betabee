/**
 * [INPUT]: 依赖分析请求、阶段更新与最终报告数据
 * [OUTPUT]: 对外提供 AnalysisStore 有界内存任务仓库
 * [POS]: store 模块的唯一状态源，隔离 HTTP 层与异步分析生命周期
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { randomUUID } from "node:crypto";

const initialProgress = { stage: "queued", percent: 3, message: "分析任务已加入队列" };

export class AnalysisStore {
  constructor({ maxJobs = 100, ttlMs = 3_600_000 } = {}) {
    this.jobs = new Map();
    this.maxJobs = maxJobs;
    this.ttlMs = ttlMs;
  }

  create(input) {
    this.prune();
    const now = new Date().toISOString();
    const job = { id: randomUUID(), status: "queued", input, progress: initialProgress, createdAt: now, updatedAt: now };
    this.jobs.set(job.id, job);
    this.enforceCapacity();
    return this.serialize(job);
  }

  update(id, patch) {
    const job = this.jobs.get(id);
    if (!job) return null;
    Object.assign(job, patch, { updatedAt: new Date().toISOString() });
    return this.serialize(job);
  }

  get(id) {
    const job = this.jobs.get(id);
    return job ? this.serialize(job) : null;
  }

  prune(now = Date.now()) {
    for (const [id, job] of this.jobs) {
      if (now - Date.parse(job.updatedAt) > this.ttlMs) this.jobs.delete(id);
    }
  }

  enforceCapacity() {
    while (this.jobs.size > this.maxJobs) this.jobs.delete(this.jobs.keys().next().value);
  }

  serialize(job) {
    return structuredClone(job);
  }
}
