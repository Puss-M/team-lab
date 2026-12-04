# 部署到自有服务器

Next.js 以 `output: "standalone"` 构建，`node server.js` 运行，端口 **3010**；
Caddy 终止 TLS 并反代。成员数据在 `/srv/swift/var/members.json`。

> 先在 `/etc/caddy/sites/swift.caddy` 里只放 `team.gofintech.cn` 一段，
> Caddy 会自动申请证书。子域等 DNS 就绪后再加。

## 一次性准备（服务器）

```bash
adduser --system --group --home /srv/swift swift
mkdir -p /srv/swift/releases /srv/swift/var
chown -R swift:swift /srv/swift
```

`/etc/systemd/system/swift.service`:

```ini
[Unit]
Description=Swift Coding Club
After=network.target

[Service]
Type=simple
User=swift
Group=swift
WorkingDirectory=/srv/swift/current
Environment=NODE_ENV=production
Environment=PORT=3010
Environment=HOSTNAME=127.0.0.1
Environment=DATA_DIR=/srv/swift/var
Environment=SESSION_COOKIE_DOMAIN=gofintech.cn
EnvironmentFile=/srv/swift/.env
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/srv/swift/var

[Install]
WantedBy=multi-user.target
```

`/srv/swift/.env`（`chmod 600`，属主 swift）:

```bash
SESSION_SECRET=<openssl rand -base64 32>
```

`/etc/caddy/sites/swift.caddy`:

```caddy
# team.gofintech.cn —— 实验室主站（邀请制）
team.gofintech.cn {
	encode zstd gzip
	request_body { max_size 8MiB }
	route {
		reverse_proxy 127.0.0.1:3010 {
			transport http { dial_timeout 5s response_header_timeout 60s }
			header_up X-Forwarded-Proto {scheme}
		}
	}
	header -Server
	log {
		output file /var/log/caddy/swift.access.log { roll_size 20MiB roll_keep 7 }
		format json
	}
}
```

> 子域（`talk.` / `notes.` / `tools.`）先指向同一后端；等各自内容成型再拆分。

## 每次发布

```bash
export HOST=user@your-server           # 必填
export KEY=~/.ssh/your_deploy_key      # 可选，默认 ~/.ssh/id_ed25519
./deploy/release.sh                    # 构建、上传、切版本、重启
```

## DNS

`team` / `talk` / `notes` / `tools` 四条 A 记录指向服务器公网 IP。
如果 `gofintech.cn` 还在 Cloudflare 代理后面，需要**先关闭这些记录的橙色云**
（或改用 Cloudflare Tunnel），否则 Caddy 申请证书会失败。
