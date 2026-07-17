# BetaBee

> Your first 100 AI users.

在真实用户到来之前，让一组具有不同需求、经验、耐心和付费意愿的 AI 用户先阅读你的产品页面。

BetaBee 会抓取公开网页，理解产品定位，生成六类差异化用户反馈，并输出共性困惑、流失原因和最值得优先修改的三到五件事。

在线体验：<https://betabee.okethan.com>

## 当前 MVP

```text
输入网址 → 安全抓取公开页面 → 理解产品 → 生成用户画像 → 聚合反馈 → 输出优先级
```

- 不点击页面、不注册账号、不执行表单。
- 拒绝 localhost、私网和保留网络地址。
- 使用 DeepSeek V4 Flash 生成结构化中文报告。
- 未配置 API Key 时进入明确标注的 Demo 模式。
- 分析任务当前保存在进程内存中，服务重启后不会保留。

## 本地运行

要求 Node.js 20.12 或更高版本。

```bash
npm ci
cp .env.example .env
npm start
```

打开 <http://127.0.0.1:3000>。

在 `.env` 中配置：

```dotenv
DEEPSEEK_API_KEY=<your-deepseek-api-key>
DEEPSEEK_MODEL=deepseek-v4-flash
DEMO_MODE=false
```

不要提交 `.env`。仓库只提供不含真实凭证的 `.env.example`。

## 测试

```bash
npm test
npm audit --omit=dev
```

测试覆盖网络地址策略、HTML 提取、跳转与空壳页面、任务生命周期和 DeepSeek 请求契约。

## 架构

```text
浏览器
  ↓
Nginx / Node HTTP
  ├── public/          单页产品界面
  ├── src/services/    抓取、提示词与 AI 分析
  └── src/store/       内存任务状态
```

产品边界和长期愿景见 [prd.md](./prd.md)，生产部署说明见 [deploy/README.md](./deploy/README.md)。

## 安全说明

- API Key 只从服务端环境读取，不进入浏览器资源和 API 响应。
- 每次重定向都会重新执行公共网络地址校验。
- 网页内容被视为不可信数据，提示词明确隔离页面指令。
- 生产环境只监听回环地址，并通过 Nginx 暴露和限流。
