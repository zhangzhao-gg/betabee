# BetaBee - AI 合成用户研究与产品体验平台
Node.js 20+ + 原生 Web API + Cheerio + Undici + DeepSeek Chat Completions API

<directory>
deploy/ - Ubuntu 生产部署定义（systemd + Nginx，端口 3004）
public/ - 单页产品界面（3 业务文件：index.html、styles.css、app.js）
src/ - 服务端应用边界（2 业务文件 + 2 子目录：services、store）
test/ - Node 原生测试集（覆盖网络安全、抓取和任务状态）
ui/ - TRAE 生成的历史页面原型，仅作为视觉参考
</directory>

<config>
README.md - 面向开源使用者的产品介绍、本地运行、测试、架构与安全入口。
package.json - 定义启动、开发和测试命令及最小运行依赖。
package-lock.json - 锁定可复现的依赖版本。
.env.example - 声明端口、DeepSeek Key、模型与 Demo 模式配置。
.gitignore - 隔离本地密钥、依赖与运行产物。
prd.md - 定义 BetaBee 的 MVP 边界、用户价值与长期 Agent 集群愿景。
</config>

## 架构决策

- 使用原生 Node HTTP 服务和浏览器 ES Modules，缩短交付链并避免构建工具成为比赛环境故障点。
- 分析以异步内存任务呈现：`POST /api/analyses` 创建任务，`GET /api/analyses/:id` 获取进度与报告。
- 抓取只访问公开 HTTP(S) 页面，并在解析域名后拒绝本机、私网和保留地址，避免 SSRF。
- 所有网页抓取共享完整桌面浏览器请求画像，避免目标站点因自定义爬虫 UA 返回降级空壳。
- 生产 Node 服务只监听 127.0.0.1，公网请求必须经过带创建任务限流的 Nginx。
- 出站 HTTPS 在代理环境使用 Undici ProxyAgent，并在 macOS 读取系统钥匙串信任链；无代理时网页抓取继续使用解析后地址钉扎。
- 配置 `DEEPSEEK_API_KEY` 时调用 DeepSeek V4 Flash；未配置时进入明确标注的 Demo 分析，不冒充真实模型结果。
- 当前不持久化报告；进程重启即清空，符合比赛 MVP 边界。

## 开发规范

- 每个业务文件维护 INPUT/OUTPUT/POS 契约；接口、依赖或职责变化时同步更新 L2/L1。
- 每个模块只暴露一个清晰职责，错误统一转换为用户可理解的稳定错误码。
- 所有外部输入先校验；网页正文截断后再进入模型，禁止把 DeepSeek 密钥发送到浏览器。
- 页面必须响应式、键盘可操作，并覆盖加载、空、错误、成功四种状态。

## 运行

- `npm install`：安装依赖。
- `npm run dev`：监听文件并启动开发服务。
- `npm start`：启动生产模式服务。
- `npm test`：运行全部单元与集成测试。

## 变更日志

- 2026-07-17：补充开源 README、敏感文件忽略规则并净化部署手册中的服务器地址。
- 2026-07-16：部署至 https://betabee.okethan.com，启用 ECDSA HTTPS、自动续期与 127.0.0.1:3004 内网监听。
- 2026-07-16：新增 betabee.okethan.com 的独立 systemd/Nginx 部署定义与公网分析限流。
- 2026-07-16：统一网页请求画像并补充空壳页面诊断，修复百度等站点返回内容过少的问题。
- 2026-07-15：建立可运行 MVP 架构，接入安全网页抓取、异步分析任务与单页报告体验。
- 2026-07-15：建立 GEB L1/L2/L3 文档体系与赛事展示叙事。
