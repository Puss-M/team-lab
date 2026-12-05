# 部署

完整交接手册见 **[../docs/HANDOVER.md](../docs/HANDOVER.md)**。这里只放操作要点。

## 拓扑

| 项 | 值 |
| --- | --- |
| 构建产物 | `output: "standalone"`，`node server.js` |
| 端口 | `3010` |
| 数据 | `/srv/swift/var/members.json`（+ `backups/`、`avatars/`） |
| 反向代理 | Caddy，`/etc/caddy/sites/swift.caddy` |
| 服务 | `swift.service` |
| 发布 | `/srv/swift/releases/<时间戳>`，`current` 为软链 |

## 一次性准备

```bash
adduser --system --group --home /srv/swift swift
mkdir -p /srv/swift/releases /srv/swift/var
chown -R swift:swift /srv/swift
chmod 750 /srv/swift/var

install -m 600 /dev/null /srv/swift/.env
# 写入：SESSION_SECRET（openssl rand -base64 32）、DATA_DIR、PORT、HOSTNAME
chown swift:swift /srv/swift/.env

cp swift.service /etc/systemd/system/
systemctl enable --now swift

cp swift.caddy /etc/caddy/sites/
systemctl reload caddy
```

`swift.service` 和 `swift.caddy` 都在本目录，已包含数据目录写权限、
内部路径 `noindex` 和日志滚动。

## 每次发布

```bash
HOST=user@server ./deploy/release.sh

# Windows + 中文用户名时，OpenSSH 会用错代码页拼 known_hosts 路径，
# 报 "Host key verification failed"（密钥其实是好的）。显式传路径即可：
KNOWN_HOSTS="$HOME/.ssh/known_hosts" HOST=user@server ./deploy/release.sh
```

脚本会依次执行类型检查和测试，构建，上传，切软链，重启，然后**用
`/` 的健康检查确认返回 200**。任一步失败会自动切回上一个 release。

## 旧版本清理

`release.sh` 在健康检查通过后会删掉第 6 个及更早的 release（始终保留当前版本
和可回滚的上一个版本）。每次发布都是一个完整 standalone 包，不清理的话小硬盘
VPS 迟早写满——磁盘满了之后所有数据写入都会失败。

## 异地备份（可选）

```bash
systemctl enable --now swift-backup.timer   # 每天 03:20 左右
echo 'BACKUP_TARGET=user@host:/path' >> /srv/swift/.env
```

没配 `BACKUP_TARGET` 时脚本直接退出，装上不用也不会报错。

## DNS

`team.gofintech.cn` 一条 **A 记录**指向服务器公网 IP（`103.240.199.16`），代理状态
**关闭（灰云）**。

> 历史：这条记录原本是 `CNAME → team-lab.pages.dev` 且开着橙云，站点实际跑在
> Cloudflare Pages 上，源站从未被访问过。2026-12-05 改为 A 记录 + 灰云后，
> Caddy 才签出证书。如果将来又要挂回 Pages，改回 CNAME 即可。

**必须是灰云（DNS only）。** Caddy 用 HTTP-01 签 Let's Encrypt 证书，
橙色云（代理开启）会让验证失败；反复重试还会触发 Let's Encrypt 限流。
站内的 `cinyama.gofintech.cn` 就是灰云的参照。

## 不做的事

- 不拆子域。一个站内分区分就够——三套认证和运维成本对「没人接手」最不利。
- 不用 `next start`。
- 不把 `var/` 提交进仓库。
