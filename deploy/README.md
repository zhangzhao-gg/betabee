# BetaBee 部署

生产地址：`https://betabee.okethan.com`

运行拓扑：浏览器 → Nginx 443 → `betabee.service` → `127.0.0.1:3004`。

## 日常更新

```bash
rsync -avz --delete \
  --exclude='node_modules' --exclude='.git' --exclude='.env' \
  --exclude='test' --exclude='ui' \
  -e ssh ./ ubuntu@<server-ip>:/opt/betabee/

ssh ubuntu@<server-ip> '
  cd /opt/betabee &&
  npm ci --omit=dev &&
  sudo install -m 0644 deploy/betabee.service /etc/systemd/system/betabee.service &&
  sudo systemctl daemon-reload &&
  sudo systemctl restart betabee
'
```

`.env` 只在服务器首次部署时同步，此后更新必须排除，避免覆盖生产密钥。

## 运维检查

```bash
ssh ubuntu@<server-ip> 'sudo systemctl status betabee'
ssh ubuntu@<server-ip> 'sudo journalctl -u betabee -f'
curl -fsS https://betabee.okethan.com/api/health
```

Nginx 或证书配置变化时，先执行 `sudo nginx -t`，成功后才能 reload。证书由 `certbot.timer` 自动续期。
