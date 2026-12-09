# Swift Coding Club

[![CI](https://github.com/Puss-M/team-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/Puss-M/team-lab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**写代码，也写研究。**
The AI & Quant Trading Community at SWUFE — 西南财经大学 AI × 量化交易社区。

这个站点的目标不是「有个网站」，而是**能传下去**：每一届的人找得到上一届，
每一届踩过的坑留得下来，即使哪天没人维护了，数据也不会跟着消失。

---

## 先看一个可以验证的细节

活动表单里填「12 月 6 日 19:30」，部署在 UTC 的服务器也应当按北京时间保存。
而「2 月 31 日」不能被悄悄顺延到 3 月。无需会员账号、示例数据库或安装依赖，
用 Node 24 在仓库根目录即可查看这组边界条件：

```sh
node --test --experimental-strip-types tests/time.test.ts
```

测试同时覆盖闰年、跨时区的结束时间，以及内部活动链接；它不是整站验收。

## 两种界面，一套语言

站点**故意**分成两张皮，它们共用纸色、墨黑和那一点信号红，但节奏完全不同：

| | 对外 `/` | 对内 `/internal` |
| --- | --- | --- |
| 像什么 | 一本研究通讯 | 一个每天打开的工作台 |
| 骨架 | 报头、分栏、账本式表格 | 紧凑顶栏 + 手机底部标签 |
| 首要场景 | 别人第一次了解我们 | 手机上扫码进来，五分钟填完档案 |
| 排版密度 | 疏（可以慢慢读） | 密（一屏看到重点） |

对内空间不继承对外站的导航和页脚——这是两个 route group
（`(site)` 与 `internal`）各自带 chrome 的原因。

---

## 内部空间有什么

| 页面 | 作用 |
| --- | --- |
| `/internal` | 工作台：本周活动、待处理求助、新动态、可以请教的人、近半年活跃度 |
| `/internal/members` | 找人：按「能帮什么」、届别、城市筛，卡片带头像 |
| `/internal/members/[id]` | 个人档案：路径时间线、教育、写过的经验，右侧「向 TA 请教」 |
| `/internal/asks` | 求助收件箱：别人问你的、你问别人的、回复线程 |
| `/internal/map` | 地球：打开就对准成员分布，同城聚合，个人档案里以本人为中心 |
| `/internal/destinations` | 去向：按学校 / 公司列出人和相关经验 |
| `/internal/experiences` | 经验库：申请、求职、课程、论文复盘，带模板和「最后确认」时间 |
| `/internal/feed` | 新鲜事：按话题筛，回复框点开才出现 |
| `/internal/events` `resources` `projects` `announcements` | 活动、资源、项目、公告 |
| `/internal/notices` | 收件箱 |
| `/internal/me` `settings` | 档案编辑（含头像、路径时间线）、账号与密码 |
| `/internal/handover` | **数据与交接**：导出、导入、快照、操作记录 |
| `/internal/yearbook` | 年鉴：从数据自动生成，打印即 PDF |
| `/internal/applications` | 管理员：公开站「加入」页收到的申请，一键发邀请码 |
| `/internal/people` `invites` | 管理员：成员管理（重置密码、升降级、删除）、邀请码 |

---

## 传给下一个人

这部分是产品功能，不是部署笔记。

- **一次读写损坏不会毁站。** 读到无法解析的 JSON 时，文件被重命名为
  `*.corrupt-<时间>`，并且**拒绝一切写入**，直到有人恢复备份。它绝不会把
  空数据当成「新站点」——那会让下一次写入清空所有人。
- **结构性写入前自动快照。** 存 `var/backups/`：最近 8 次全留，更早的每天
  留一份（最多 60 天）。点赞和「全部已读」不触发快照，否则保留窗口会被
  高频写入冲干净。
- **原子写入。** 先写临时文件再 rename，不会留下写一半的文件。
- **一键导出** JSON + 可读 TXT，头像是 base64 一起带走的。TXT 是给「将来代码
  跑不起来」的情况准备的。
- **可选异地备份**：`deploy/swift-backup.timer` + `scripts/offsite-backup.sh`，
  配了 `BACKUP_TARGET` 才生效，没配就安静退出。
- **改密码立刻踢掉旧会话**：cookie 里带 `sessionVersion`，不必等 14 天。
- **导入前校验**：形状不对、没有成员的备份会被拒绝，不会覆盖现有数据。
- **站内交接面板** `/internal/handover` 列出数据规模、最近写入、操作记录。
- **`docs/HANDOVER.md`** 是给接手人的手册：服务器、域名、证书、故障排查、
  交接清单、恢复演练。

---

## 快速开始

```bash
npm install
npm run dev            # http://localhost:3000
```

`.env.local`：

```bash
SESSION_SECRET=...     # openssl rand -base64 32，生产环境必填
```

数据库为空时，**第一个注册的人自动成为管理员**，之后所有人都需要邀请码。

### 命令

```bash
npm run typecheck      # tsc --noEmit
npm test               # node --test（数据加固、时区、Markdown、限流、搜索、链接、档案模型）
npm run lint           # eslint
npm run build          # 生产构建（output: standalone）
npm start              # 起 standalone 服务，自动补齐静态资源
```

> **不要用 `next start`。** 项目是 `output: "standalone"`，`next start` 会跑旧产物。
> `npm start` 会先把 `.next/static` 和 `public/` 补进 bundle，再启动 `server.js`。

---

## 数据

全部内容是一个 JSON：`<DATA_DIR>/members.json`（默认 `./var`）。
`var/` 已被 git 忽略——里面有密码哈希，永远不要提交。

`src/lib/members/` 的分工：

| 文件 | 内容 |
| --- | --- |
| `db.ts` | 文件读写、快照、损坏处理（零依赖，可单测） |
| `store.ts` | 全部数据模型和业务规则 |
| `actions.ts` | 全部服务端动作 |
| `session.ts` | HMAC 签名 cookie |
| `rate.ts` | 登录 / 注册 / 改密码限流 |
| `pure.ts` | 无依赖纯函数（档案完成度、邀请状态、标签解析…） |
| `markdown.ts` | 成员长文的 Markdown 解析（不执行 MDX） |
| `datetime.ts` | 活动时间：按 Asia/Shanghai 解析与展示 |
| `urls.ts` | 链接校验（拒绝 javascript:/data:、内网地址、短链） |
| `search-tokens.ts` | 搜索分词（空格与中文标点，AND 匹配） |
| `schools.ts` | 学校名归一（UMD / 马里兰大学 → University of Maryland） |
| `places.ts` | 城市 / 国家表，含别名归一 |
| `topics.ts` | 动态分类 |

换数据库只需要重写 `store.ts` 的数据访问，页面和动作不动。

---

## 部署

见 **[docs/HANDOVER.md](docs/HANDOVER.md)**（交接手册，含从零重建、故障排查、
恢复演练）与 `deploy/`。

```bash
HOST=user@server ./deploy/release.sh   # 类型检查 → 测试 → 构建 → 上传 → 健康检查 → 失败自动回滚
```

---

## 加入

邀请制。找一位在册成员，或写信到
[club@gofintech.cn](mailto:club@gofintech.cn) — 见 [/join](https://team.gofintech.cn/join)。
