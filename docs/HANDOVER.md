# 交接手册 · Swift Coding Club 实验室站

写给**接手的人**。假设你会照着步骤操作、能改一点代码，但没参与过这个项目。
如果哪一步和你看到的不一样，以仓库里的代码为准，并顺手改掉这份文档。

---

## 1. 这个东西是什么

西南财经大学 AI × 量化交易社区的网站，一个 Next.js 应用，跑在你自己的一台服务器上。

- **对外**：`/` 首页、`/blog` 公开日志、`/join` 申请加入。
- **对内**：`/internal` 邀请制空间，需要账号。
- **数据**：全部存在服务器上的**一个 JSON 文件**里，没有数据库。

```
会员账号 · 动态 · 公告 · 活动 · 资源 · 项目 · 经验帖 · 求助 · 邀请码
        ↓ 全部在
  <DATA_DIR>/members.json        （默认 DATA_DIR=/srv/swift/var）
  <DATA_DIR>/backups/            （自动快照，滚动保留 20 份）
  <DATA_DIR>/avatars/            （成员头像）
```

## 2. 你最先要做的三件事

**第一，确认备份。**

```bash
ssh <user>@<server>
sudo -u swift ls -la /srv/swift/var/backups | tail -5
```

如果看不到文件，说明还没有人改过数据，或者备份目录权限不对。立刻在站内
「数据与交接」页点一次「在服务器上存一份快照」，确认能生成文件。

**第二，把备份复制出去。**

服务器会坏、会被停、会欠费。至少每月下载一次：

站内 → 管理 → 数据与交接 → 「下载完整备份（JSON）」，存到你自己的网盘。

**第三，读懂「数据与交接」页。**

登录管理员账号，进 `/internal/handover`。那里有实时的人数、最近写入时间、
操作记录，以及导入导出的入口。这份文档和那一页是配套的。

## 3. 数据安全机制（重要）

代码里有四层保护，换了实现也别把它们弄丢：

1. **文件损坏时拒绝写入。** `src/lib/members/db.ts` 读到无法解析的 JSON 时，
   会把坏文件重命名为 `members.json.corrupt-<时间>`，然后**拒绝一切写入**，
   直到有人手动恢复。它不会把空数据当成「新站点」——那会让下一次写入清空所有人。
2. **结构性写入前自动快照。** 快照在 `backups/`。点赞、「全部已读」这类高频且
   不会丢数据的操作**不**触发快照——否则一个活跃的晚上就能把保留窗口冲干净。
   保留策略分层：最近 8 次全留，更早的每天留一份。
3. **原子写入。** 先写临时文件再 `rename`，所以不会出现写一半的文件。
   导入/恢复也走同一条串行队列，不会和正在进行的写入互相踩。
4. **头像也在备份里。** 导出的 JSON 带 `avatars` 字段（base64），
   恢复时一并写回；否则换机之后每个人的头像都会 404。

### 会话与密码

- Session cookie 里带 `sessionVersion`。改密码或管理员重置后，**所有旧 cookie
  立刻失效**，不必等 14 天过期。
- 登录同时按「邮箱」和「IP」两个维度限流，换邮箱爆破和针对单人的锁定都挡住了。
- 退出登录是 POST，不是 GET。用链接打开只会看到一个确认按钮。

## 4. 部署

### 4.1 现在的服务器

| 项目 | 值 |
| --- | --- |
| 主机 | 见团队密码管理器（不写进仓库） |
| 系统 | Debian 12 |
| 应用端口 | `3010` |
| 反向代理 | Caddy，配置在 `/etc/caddy/sites/swift.caddy` |
| 域名 | `team.gofintech.cn` |
| 服务名 | `swift.service`（systemd） |
| 数据目录 | `/srv/swift/var` |
| 发布目录 | `/srv/swift/releases/<时间戳>`，`/srv/swift/current` 是软链 |

### 4.2 发布一次

在本地仓库根目录：

```bash
HOST=<user>@<server> ./deploy/release.sh
```

脚本会：构建 → 打包 → 上传 → 解到新 release 目录 → 切换 `current` 软链 →
重启服务。失败时 `current` 指回上一个版本，回滚就是再切一次软链。

### 4.3 从零重建

```bash
# 1. 装 Node 22 + Caddy
# 2. 建用户和目录
sudo useradd -r -m -d /srv/swift swift
sudo mkdir -p /srv/swift/{releases,var}
sudo chown -R swift:swift /srv/swift

# 3. 环境变量
sudo -u swift tee /srv/swift/.env <<'EOF'
SESSION_SECRET=<openssl rand -base64 32 生成>
DATA_DIR=/srv/swift/var
PORT=3010
NODE_ENV=production
EOF

# 4. systemd
sudo cp deploy/swift.service /etc/systemd/system/
sudo systemctl enable --now swift

# 5. Caddy
sudo cp deploy/swift.caddy /etc/caddy/sites/
sudo systemctl reload caddy
```

**注意**：项目是 `output: "standalone"`，启动命令必须是
`node .next/standalone/server.js`，**不能用 `next start`**，否则跑的是旧产物。

## 5. 域名与证书

- DNS 在 Cloudflare 上管理。
- Caddy 用 HTTP-01 签发 Let's Encrypt 证书，**要求该记录是灰云（DNS only）**。
  橙色云（代理开启）会让 HTTP-01 验证失败，证书签不下来。
- 现有子域（如 `cinyama.gofintech.cn`）都是灰云，可参照。
- 换域名：改 DNS 灰云 A 记录 → 改 `deploy/swift.caddy` 的域名 →
  `systemctl reload caddy`。Caddy 会自动重新签证书。

## 6. 第一个账号

**数据库为空时**，第一个注册的人自动成为管理员，不需要邀请码。
所以新部署后请立刻自己注册一个，否则别人抢先注册就成了管理员。

之后所有新成员都需要邀请码：管理员在 `/internal/invites` 生成，可以出二维码。

## 7. 常见故障

| 现象 | 查什么 |
| --- | --- |
| 全站 502 | `systemctl status swift`；`journalctl -u swift -n 50` |
| 登录后立刻掉回登录页 | `SESSION_SECRET` 是否为空或改过（改过会让所有旧 cookie 失效，属正常） |
| 页面报「数据文件损坏」 | 见第 3 节；从 `backups/` 里复制一份回来，或站内用「从备份恢复」 |
| 证书签不下来 | 域名是不是还在橙云；`sudo caddy validate`；`journalctl -u caddy` |
| 头像不显示 | `/srv/swift/var/avatars/` 权限；未登录时故意返回 404 |
| 数据没保存 | 磁盘满（`df -h`）；或文件只读（`ls -l /srv/swift/var`） |

## 8. 每年该做的事

| 时间 | 事 |
| --- | --- |
| 9 月 | 招新：生成邀请码 → 二维码 → 新生五分钟填完档案 |
| 6 月 | 毕业：请毕业生把档案状态改成「校友」，写一篇复盘 |
| 6 月 | 换届：**交接清单**（见下）+ 一次恢复演练 |
| 任意 | 打开 `/internal/yearbook`，浏览器打印成 PDF，存档并群发 |

### 交接清单

- [ ] 服务器 SSH 密钥：新负责人加进去，旧负责人删掉
- [ ] Cloudflare 账号：转移域名管理权限，或至少加一个管理员
- [ ] GitHub 仓库：加新负责人为 collaborator
- [ ] `SESSION_SECRET` 在新负责人手里有一份（密码管理器）
- [ ] 至少一次「下载备份 → 在本地恢复」的演练
- [ ] 把这份文档过一遍，改掉过时的部分

## 9. 恢复演练（每学期一次，十分钟）

目的是确认备份真的能用，而不是假设。

```bash
# 本地起一个临时实例，指向一份复制的备份
mkdir -p /tmp/restore-test
cp <下载的备份>.json /tmp/restore-test/members.json
DATA_DIR=/tmp/restore-test SESSION_SECRET=dev-secret-at-least-16 npm run dev
```

打开 `http://localhost:3000/internal/members`，确认能看到成员。
看完删掉 `/tmp/restore-test`。

## 9.5 异地备份（可选，强烈建议）

站内快照和服务器在同一块磁盘上：它能救「改坏了」，救不了「服务器没了」。

```bash
# 装一次
cp deploy/swift-backup.service /etc/systemd/system/
cp deploy/swift-backup.timer   /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now swift-backup.timer

# 配置目标（rsync 可达即可：另一台机器、NAS、对象存储的挂载点）
echo 'BACKUP_TARGET=user@backup-host:/srv/backups/swift' | sudo tee -a /srv/swift/.env
echo 'BACKUP_KEEP_DAYS=90' | sudo tee -a /srv/swift/.env

# 立刻验证一次
sudo -u swift /srv/swift/current/scripts/offsite-backup.sh
```

没配 `BACKUP_TARGET` 时脚本直接退出 0，所以装上忘了也没关系。

## 10. 代码地图

```
src/app/                   页面（App Router）
  internal/(auth)/         登录、注册
  internal/(members)/      登录后的全部页面
  internal/signout/        退出（GET）
  internal/avatars/[id]/   头像（需登录）
src/components/members/    内部空间的组件，都带 wb- 前缀的样式
src/components/home/       公开首页
src/lib/members/
  db.ts                    JSON 读写、快照、损坏处理
  store.ts                 全部业务数据和规则
  actions.ts               全部服务端动作
  session.ts               cookie 会话
  rate.ts                  登录限流
  pure.ts                  无依赖的纯函数（可测试）
  markdown.ts              成员长文的 Markdown 解析
  places.ts                城市与国家表
  topics.ts                动态分类
deploy/                    发布脚本、systemd、Caddy
docs/                      这份文档
tests/                     node --test 测试
```

## 11. 不要做的事

- **不要**把 `var/` 提交到 git（里面有密码哈希）。已在 `.gitignore`。
- **不要**把 `SESSION_SECRET` 提交或贴到聊天里。
- **不要**在橙云状态下反复重试签证书——会触发 Let's Encrypt 限流。
- **不要**手工编辑 `members.json` 后不备份。改之前先复制一份。
- **不要**用 `next start` 启动生产环境。
