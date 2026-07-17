# deploy/
> L2 | 父级: ../AGENTS.md

成员清单
betabee.service: systemd 生产服务单元，以 ubuntu 用户在 127.0.0.1:3004 运行 Node 应用并自动重启。
nginx.conf: betabee.okethan.com HTTPS、HTTP 跳转、反向代理与分析创建接口限流配置。
README.md: 生产地址、日常更新、密钥保护与运维检查手册。

依赖边界
部署层只编排 `/opt/betabee` 中的应用；不复用、不重启、不覆盖 worker-agent 及其他站点服务。

[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
