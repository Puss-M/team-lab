# 环境变量

复制为 `.env.local` 后填写。

```bash
# 会话签名密钥（必填，生产环境必须是强随机值）
# 生成：openssl rand -base64 32
SESSION_SECRET=

# 可选：数据目录（默认 ./var，成员与邀请以 JSON 存放）
# 换成 Supabase / D1 时改 src/lib/members/store.ts 的实现即可
```

## 成员数据

- 位置：`./var/members.json`（已在 `.gitignore` 中忽略）
- 内容：成员账号（邮箱、scrypt 密码哈希、角色、档案）与邀请码
- 备份：直接复制该文件；恢复时覆盖回去
- 迁移到数据库：只替换 `src/lib/members/store.ts` 的读写实现，页面和 actions 不用改

## 部署注意

- 需要 Node 运行时（`next start`），不能静态导出：成员区依赖 Cookie 与文件写入
- 若部署到无盘环境（Serverless / 只读文件系统），必须先换掉 `store.ts`，改用 Supabase 或 D1
- 生产环境务必设置 `SESSION_SECRET`，否则服务会拒绝启动会话签名
