/**
 * [INPUT]: 依赖同源分析任务 API、index.html 挂载点与 styles.css 状态类
 * [OUTPUT]: 对外提供提交、轮询、错误恢复、画像切换与完整报告渲染
 * [POS]: public 的浏览器状态机，是用户操作与服务端异步任务之间的桥梁
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

const app = document.querySelector("#app");
const homeMarkup = app.innerHTML;
const modePill = document.querySelector("#mode-pill");
const stages = ["fetching", "understanding", "personas", "aggregating"];
let pollTimer;
let activeJob;

const escapeHtml = (value = "") => String(value).replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char]);
const intentText = { yes: "愿意", maybe: "需要更多信息", no: "不愿意" };
const impactText = { high: "高影响", medium: "中影响", low: "低影响" };

async function api(path, options) {
  const response = await fetch(path, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(payload.error?.message || "网络请求失败"), payload.error || {});
  return payload;
}

function setMode(mode) {
  modePill.dataset.mode = mode;
  modePill.querySelector("span").textContent = mode === "ai" ? "AI 实时分析" : "Demo 模式";
}

function bindHome() {
  const form = document.querySelector("#analysis-form");
  document.querySelector(".advanced-toggle")?.addEventListener("click", toggleAdvanced);
  document.querySelectorAll("[data-example]").forEach((button) => button.addEventListener("click", () => {
    form.elements.url.value = button.dataset.example;
    form.elements.url.focus();
  }));
  form?.addEventListener("submit", submitAnalysis);
}

function toggleAdvanced(event) {
  const button = event.currentTarget;
  const fields = document.querySelector("#advanced-fields");
  const open = button.getAttribute("aria-expanded") !== "true";
  button.setAttribute("aria-expanded", String(open));
  button.querySelector("span").textContent = open ? "－ 收起更多上下文" : "＋ 添加更多上下文";
  fields.hidden = !open;
}

async function submitAnalysis(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type=submit]");
  const error = form.querySelector("#form-error");
  error.textContent = "";
  button.disabled = true;
  const input = Object.fromEntries(new FormData(form));
  try {
    const { job } = await api("/api/analyses", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
    rememberJob(job.id);
    await watchJob(job);
  } catch (requestError) {
    error.textContent = requestError.message;
    button.disabled = false;
  }
}

function rememberJob(id) {
  try { localStorage.setItem("betabee:last-job", id); } catch { /* 隐私模式下允许无本地记录 */ }
  location.hash = `analysis/${id}`;
}

async function watchJob(job) {
  clearTimeout(pollTimer);
  activeJob = job;
  renderProgress(job);
  if (["completed", "failed"].includes(job.status)) return finishJob(job);
  pollTimer = setTimeout(async () => {
    try { const payload = await api(`/api/analyses/${job.id}`); await watchJob(payload.job); }
    catch (error) { renderError(error, job.id); }
  }, 700);
}

function renderProgress(job) {
  const progress = job.progress || { stage: "queued", percent: 3, message: "正在准备分析" };
  const stepIndex = stages.indexOf(progress.stage);
  app.innerHTML = `<section class="app-view progress-view"><div class="progress-panel">
    <div class="status-top"><span class="brand"><span class="bee-logo" aria-hidden="true"><i></i></span>BetaBee analysis</span><span>${escapeHtml(job.id.slice(0, 8).toUpperCase())}</span></div>
    <div class="hive-loader"><div class="hive-core">B</div></div>
    <h1>${escapeHtml(progress.message)}</h1><p class="progress-message">不同背景的用户正在形成各自的第一印象。</p>
    <div class="progress-track" style="--progress:${Number(progress.percent) || 3}%"><i></i></div><div class="progress-meta"><span>ANALYSIS IN PROGRESS</span><span>${Number(progress.percent) || 3}%</span></div>
    <div class="stage-list">${stages.map((name, index) => stageItem(name, index, stepIndex)).join("")}</div>
    <p class="privacy-note">只读取网页公开内容 · 不点击 · 不注册 · 不保存账号信息</p>
  </div></section>`;
}

function stageItem(name, index, current) {
  const labels = { fetching: ["01", "读取产品"], understanding: ["02", "理解定位"], personas: ["03", "生成画像"], aggregating: ["04", "聚合报告"] };
  const state = index < current ? "done" : index === current ? "active" : "";
  return `<div class="stage-item ${state}"><b>${labels[name][0]} · ${state === "done" ? "完成" : state === "active" ? "进行中" : "等待"}</b>${labels[name][1]}</div>`;
}

function finishJob(job) {
  if (job.status === "failed") return renderError(job.error || new Error("分析失败"), job.id);
  location.hash = `report/${job.id}`;
  renderReport(job);
}

function reportMetric(label, value) {
  return `<article class="metric-card"><small>${label}</small><b>${escapeHtml(value)}</b></article>`;
}

function renderReport(job) {
  activeJob = job;
  const { report, source } = job;
  document.title = `${report.product.name} 分析报告 · BetaBee`;
  app.innerHTML = `<div class="app-view report-page">
    <section class="report-hero"><div class="shell"><div class="report-meta"><button class="back-link" data-action="home">← 分析另一个产品</button><a class="source-chip" href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">↗ ${escapeHtml(source.title)}</a></div>
      <div class="report-header"><h1><small>PRODUCT EXPERIENCE REPORT</small>${escapeHtml(report.product.name)}</h1><div class="score-block"><strong>${Number(report.clarityScore)}</strong><span> / 100 清晰度</span></div></div>
      <p class="report-summary">${escapeHtml(report.summary)}</p>
      ${job.mode === "demo" ? '<p class="demo-notice"><b>Demo 模式：</b>当前未配置 OpenAI API Key。本报告根据真实抓取的页面信息用确定性规则生成，用于演示产品流程，不代表模型研究结论。</p>' : `<p class="demo-notice" style="border-color:#b8dccc;background:#eaf7f1;color:#28684f"><b>AI 分析：</b>本报告由 ${escapeHtml(job.model)} 基于抓取到的公开页面内容生成。</p>`}
    </div></section>
    <div class="shell report-body">
      <div class="metric-grid">${reportMetric("产品类别", report.product.category)}${reportMetric("可能的目标用户", report.product.targetAudience.join("、"))}${reportMetric("页面主要行动", report.product.primaryAction)}</div>
      <section class="report-section"><div class="report-section-head"><h2>六位用户，六种判断</h2><p>选择用户查看他的需求、顾虑和第一人称反馈。差异不是噪声，而是产品真正面对的现实。</p></div><div class="persona-layout"><div class="persona-list">${report.personas.map((persona, index) => personaButton(persona, index)).join("")}</div><div id="persona-detail">${personaDetail(report.personas[0])}</div></div></section>
      <section class="report-section"><div class="report-section-head"><h2>共性信号</h2><p>跨画像反复出现的模式，比任何单条意见更值得进入产品决策。</p></div><div class="finding-columns">${findingCard("用户认可什么", report.strengths)}${findingCard("用户困惑什么", report.confusions)}${findingCard("为什么可能离开", report.dropoffReasons)}${findingCard("页面还缺什么", report.missingInformation)}</div></section>
      <section class="report-section"><div class="report-section-head"><h2>优先修改建议</h2><p>先处理影响用户理解与信任的根因，再增加新功能。</p></div><div class="priority-list">${report.priorities.map(priorityItem).join("")}</div><div class="report-actions"><button class="secondary-button" data-action="copy">复制报告摘要</button><button class="secondary-button" data-action="home">新建分析</button></div></section>
    </div></div>`;
  bindReport();
  scrollTo({ top: 0, behavior: "instant" });
}

function personaButton(persona, index) {
  return `<button class="persona-button ${index === 0 ? "active" : ""}" data-persona="${index}"><span class="persona-avatar">${escapeHtml(persona.name.slice(0, 1))}</span><span><b>${escapeHtml(persona.name)} · ${escapeHtml(persona.type)}</b><small>${escapeHtml(persona.identity)}</small></span><span>→</span></button>`;
}

function personaDetail(persona) {
  return `<article class="persona-detail"><div class="persona-detail-top"><span class="tag">${escapeHtml(persona.type)}</span><span class="tag">注册：${intentText[persona.signupIntent] || "未知"}</span></div><p class="persona-quote">${escapeHtml(persona.quote)}</p><div class="persona-facts"><div><small>最感兴趣</small><b>${escapeHtml(persona.interest)}</b></div><div><small>最大困惑</small><b>${escapeHtml(persona.confusion)}</b></div><div><small>给你的一条建议</small><b>${escapeHtml(persona.suggestion)}</b></div></div></article>`;
}

function findingCard(title, items) {
  return `<article class="finding-card"><h3>${title}</h3><ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></article>`;
}

function priorityItem(item, index) {
  return `<article class="priority-item"><span class="priority-rank">${String(index + 1).padStart(2, "0")}</span><h3>${escapeHtml(item.title)}</h3><div class="priority-copy"><b>${escapeHtml(item.reason)}</b>${escapeHtml(item.action)}</div><span class="impact ${item.impact}">${impactText[item.impact] || item.impact}</span></article>`;
}

function bindReport() {
  document.querySelectorAll("[data-persona]").forEach((button) => button.addEventListener("click", () => {
    document.querySelectorAll("[data-persona]").forEach((item) => item.classList.toggle("active", item === button));
    document.querySelector("#persona-detail").innerHTML = personaDetail(activeJob.report.personas[Number(button.dataset.persona)]);
  }));
  document.querySelectorAll("[data-action=home]").forEach((button) => button.addEventListener("click", showHome));
  document.querySelector("[data-action=copy]")?.addEventListener("click", copySummary);
}

async function copySummary(event) {
  const report = activeJob.report;
  const text = `${report.product.name}｜清晰度 ${report.clarityScore}/100\n${report.summary}\n\n优先建议：\n${report.priorities.map((item, index) => `${index + 1}. ${item.title}：${item.action}`).join("\n")}`;
  try { await navigator.clipboard.writeText(text); event.currentTarget.textContent = "已复制 ✓"; }
  catch { event.currentTarget.textContent = "复制失败，请手动选择"; }
}

function renderError(error, jobId) {
  clearTimeout(pollTimer);
  app.innerHTML = `<section class="app-view error-view"><article class="error-card"><span class="error-icon">!</span><p class="eyebrow" style="justify-content:center"><span></span> ${escapeHtml(error.code || "ANALYSIS_ERROR")}</p><h1>这次没有分析成功。</h1><p>${escapeHtml(error.message || "请检查网址后重试")}</p><button class="primary-button" data-action="home"><span>返回重新分析</span><span>→</span></button>${jobId ? `<button class="secondary-button" style="margin-top:12px" data-action="retry" data-job="${escapeHtml(jobId)}">检查任务状态</button>` : ""}</article></section>`;
  document.querySelector("[data-action=home]").addEventListener("click", showHome);
  document.querySelector("[data-action=retry]")?.addEventListener("click", () => loadJob(jobId));
}

function showHome() {
  clearTimeout(pollTimer);
  activeJob = null;
  document.title = "BetaBee — Your first 100 AI users";
  location.hash = "home";
  app.innerHTML = homeMarkup;
  bindHome();
  scrollTo({ top: 0, behavior: "smooth" });
}

async function loadJob(id) {
  try { const { job } = await api(`/api/analyses/${id}`); await watchJob(job); }
  catch (error) { renderError(error); }
}

function routeFromHash() {
  const match = location.hash.match(/^#(?:analysis|report)\/([a-f\d-]+)$/i);
  if (match) loadJob(match[1]);
  else bindHome();
}

api("/api/health").then(({ mode }) => setMode(mode)).catch(() => {
  modePill.querySelector("span").textContent = "服务未连接";
});
routeFromHash();
