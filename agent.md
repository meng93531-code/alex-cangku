# agent.md — 项目规则（AI 协作者必读）

本文件是给进入这个工作区的 AI 助手看的「项目规则」。业务决策、代码风格、上线流程都以这里为准。
面向人的使用说明在 `docs/` 三份文档里，本文件不重复他们的用法，只讲**怎么做才不出错**。

---

## 0. 这个项目是什么

「英诺克」企业官网 + 运营后台 + AI 创作平台。两个源码目录：

| 目录 | 内容 |
|---|---|
| `backend/` | Fastify + TypeScript + SQLite 后端，同时托管官网页面和后台接口 |
| `yingnuoke-ai-site/` | React 19 + Vite 8 + Tailwind 前端（官网页面 + `/#/admin` 后台页面） |

线上是**一个域名同时提供官网和后台**，没有独立的后端地址：

```
https://yingnuoke-ai-site.app.workbuddy.host/?sharecode=<SHARECODE>
```

- `sharecode` 不能丢，丢了网关会返回「链接不完整」
- 后台入口：在上面链接后接 `#/admin`
- 后端状态页：`/status?sharecode=...`，健康检查：`/api/health?sharecode=...`

本地地址：前端 `http://localhost:5173`，后端 `http://localhost:3001`。

---

## 1. 五条铁律（违反必出事）

### 1.1 线上数据库是持久化的，发布不覆盖数据（2026-12-02 实测修正）

**结论修正**：`sites_deploy` 发布时上传代码与静态产物，**不会用本地 `backend/storage/inlook.db` 覆盖线上库**。

证据：2026-12-02 14:30 那次发布前，线上有 `regtest@example.com`（member，本地库里没有）；发布完成后重新查询线上成员，该账号**仍然存在**。若按「整目录覆盖」的逻辑，它应该消失。

因此正确的认知是：

- **代码**：以本地为准，发布即同步；
- **数据**：线上与本地是两份，各自持久。线上新增的文章、图片、文案不会因为发布而丢失；
- 想让线上拿到本地数据，必须走接口或后台导入，**不能指望发布**；
- 反过来，线上产生的数据也不会自动回到本地，需要 `npm run pull:online` 拉取。

历史教训：早期文档写的是「发布覆盖线上库」，据此做过多次数据清理与清单核对，属于**基于错误前提的额外工作**。后续不要再按这个前提做发布前数据比对。

仍需保留的习惯：

- 发布前停掉本地后端，执行 `npm run db:checkpoint` 合并 WAL，避免本地库处于半写状态；
- 涉及删库、轮换 `ENCRYPTION_KEY`、改表结构，一律先做 `_backups/` 快照。

**数据备份快照分两层，别混为一谈：**

| 层面 | 位置 | 谁生成 | 用途 |
|---|---|---|---|
| 运行时备份 | `backend/storage/backups/<时间戳>/` | `backupService` 每天 03:00 自动 + 后台「设置 → 立即备份」手动 | 线上/本地的运行快照，含数据库 + 上传文件，可后台恢复 |
| 发布前快照 | 工作区根 `_backups/` | 人工在执行高风险操作前拷贝 | 上线、轮换密钥、清库前的「后悔药」，不参与服务运行 |

- **发布前必做一次发布前快照**：停服 → checkpoint → 把 `storage/inlook.db` 拷进 `_backups/`，
  文件名带时间，如 `inlook-before-deploy-20261202-104433.db`；
- `_backups/` 放在 backend 目录**外面**，发布不会带上它，也不该带上；
- 轮换 `ENCRYPTION_KEY`、清测试数据、改数据库结构前，同样先做这个快照；
- 运行时备份保留 30 天自动清理；发布前快照**人工保留**，不要自动删。

恢复方式不同：后台点「恢复」只写 `storage/inlook.db.restore` 待办，必须**停服后**执行
`npm run db:restore` 才生效（脚本会先备份当前库再覆盖）。发布前快照要回滚，则直接停服后用文件覆盖。

### 1.2 前端不能单独发布

分享域名对 `/assets/*.js` 会二次校验，单独发布静态站会白屏。唯一正确流程见第 6 节：
**前端 build → `sync:site` 拷进 `backend/public` → 发布整个 backend 目录**。

### 1.3 线上有三层代理限制，代码必须适配

| 限制 | 现象 | 规避方式 |
|---|---|---|
| WAF 拦截 URL 里的 `site.config` | 保存文案返回 403 + 整页 HTML | 用 `/api/admin/site-content-save`（key 放请求体），复位用 `/site-content-reset` |
| 网关改写 `Authorization` 头 | 后端只收到 47 字符，JWT 必失败 | 登录时写 Cookie `ynk_at`，鉴权取值顺序：`extractToken()` 里 cookie → 自定义头 → Authorization → query |
| 网关 60 秒掐断请求 | 真实出图 20–60 秒必超时 | `/api/generate` 默认异步回 202 + id，前端轮询 `/api/generations/:id` |

另外：网关 WAF 返回的是 HTML 而不是 JSON，前端 `api.ts` 必须识别 `<!doctype html` 并给中文提示，
不能把整页 HTML 当错误弹给用户。

### 1.4 模型返回的图片会过期，必须转存

硅基流动等厂商返回的是 S3 预签名临时链接（**24 小时失效**），且 `content-type` 常是
`application/octet-stream`。`generate.ts` 的 `persistImage()` 已处理：下载 → 文件头嗅探格式 →
用 `assetService.save()` 压成 WebP 存到 `storage/uploads/`，返回 `/static/` 永久地址。
**不要绕过这个函数直接把厂商 URL 回给前端。**

### 1.5 业务决策用「事件风暴选择题」问用户

除纯技术与代码问题外，凡涉及产品、运营、安全策略、界面取舍的模糊需求，**不要自己拍板**。
用选择题工具一次性给 1–4 个问题，每题 2–4 个选项，用大白话描述，标出推荐项。
信息已经足够清楚时直接执行，不要为问而问。

---

## 2. 技术栈与关键约定

| 层 | 选型 | 约定 |
|---|---|---|
| 运行时 | Node.js + TypeScript（tsx 直跑，ESM） | 导入一律带 `.js` 后缀，例如 `./config/index.js` |
| 后端框架 | Fastify 5 | 插件化注册；`decorateReply:false` 用于多次注册 static |
| 数据库 | SQLite + better-sqlite3 + Drizzle | 迁移用原生 SQL 幂等建表；不引入 PostgreSQL/Redis 等外部服务 |
| 鉴权 | JWT + Cookie | 本地 Bearer 可用；线上必须 Cookie；`requireAuth` 强制租户过滤 |
| 加密 | AES-256-GCM | `ENCRYPTION_KEY` 换值必须用 `scripts/rotate-key.mjs` 重加密存量密文 |
| 容错 | 四态熔断 + 指数退避 | 失败 1 次切备用，30 秒回探；状态持久化到 SQLite |
| 前端 | React 19 + Vite 8 + Tailwind 3.4 + HashRouter | 构建产物内联成单文件；内容走「默认值 + 覆盖值」合并 |

目录速查：

```
backend/src/
├── index.ts                  入口：插件、静态托管、状态页、健康检查、定时备份
├── config/index.ts           环境变量 zod 校验 + 生产安全闸门
├── db/                       schema / migrate / seed / prompt-seeds
├── middleware/auth-guard.ts  requireAuth / requireRole / extractToken
├── routes/                   auth / contact / content / generate / articles / admin/*
├── services/ai-gateway/      提示词 → 线路 → 熔断 → 记账；providers / vendors / prompt-guard
├── services/content-service  默认值 + 覆盖值；公开接口只回覆盖值
├── services/mail-service     SMTP（数据库配置优先于 env），发注册验证码
├── services/verification     6 位验证码：限流、哈希存储、消费与试错上限
├── utils/quota.ts            额度唯一入口：getQuota / assertQuota / consumeQuota
└── utils/session-cookie.ts   线上鉴权 Cookie（见 1.3）
```

---

## 3. 常用命令

启动（本地开发）：

```bash
cd backend && npm run dev                 # 后端 3001
cd yingnuoke-ai-site && npm run dev       # 前端 5173
```

检查（改完代码必跑）：

```bash
cd backend && npm run typecheck
cd yingnuoke-ai-site && npx tsc -b
```

测试（后端必须在跑）：

```bash
cd backend
node scripts/smoke.mjs                  # 26 项全链路冒烟（用 mock，不花钱）
npx tsx scripts/test-circuit.ts         # 16 项熔断状态机
npm run test:site                       # 21 项内容/素材/文章（含 XSS 过滤）
```

运维脚本：

| 命令 | 用途 |
|---|---|
| `npm run db:push` | 幂等建表 / 补列 |
| `npm run db:checkpoint` | 合并 WAL，发布前必跑 |
| `cp storage/inlook.db ../_backups/inlook-before-deploy-<时间戳>.db` | 发布前数据快照（在 backend 目录下执行） |
| `npm run db:restore` | 停服后应用 `.restore` 待办；脚本会先备份当前库再覆盖 |
| `npm run seed` | 种子数据（会重置自用租户为不限量，慎用） |
| `npm run sync:prompts` | 同步提示词新稿（内容变了才升版本） |
| `npm run data:clean` | 清理测试残留 |
| `npm run sync:site` | 前端产物拷进 `backend/public` |
| `node scripts/ensure-admin.mjs <email> <密码>` | 重置管理员账号 |
| `node scripts/rotate-key.mjs`（配 OLD/NEW 环境变量） | 轮换加密密钥并重加密存量 |

---

## 4. 内容与数据架构

### 4.1 官网文案：默认值 + 覆盖值

- 默认值在 `backend/src/content/defaults.ts`，也同步一份到前端 `src/data/site.ts`
- 后台改动存 `content_blocks` 表，`contentService.getOverrides()` 只回改过的块
- 公开 `GET /api/content` 只回覆盖值（默认约 0.9KB）；`?full=1` 回完整
- 构建时 `scripts/snapshot-content.mjs` 抓一份快照写进前端，作为**后端不可达时的离线兜底**
- 现在后端在线，**后台保存后前台刷新即生效，不需要重新构建**

### 4.2 文章与素材

- `articles` 表：news / case，草稿与发布分离，公开接口只回 published
- `assets` 表：上传即压缩（WebP 长边 1600 + 480 缩略图），走 `/static/`
- 富文本内容经 `sanitize-html.ts` 白名单过滤后再存
- 文章详情页同样优先走 `/api/articles`，快照兜底

### 4.3 预约 / 咨询表单

`POST /api/contact` 公开但有限流，线索落库并触发告警；后台「线索」页处理。

### 4.4 账号体系（官网访客注册）

官网访客和内部员工是**两类账号，共用一张 users 表，靠 role 区分**：

| 身份 | role | 额度来源 | 能进后台 |
|---|---|---|---|
| 官网注册访客 | `member` | `users.quota_limit`（默认 3 次） | 不能，跳 `/account` |
| 内部员工 | `admin` | `tenants.quota_limit` | 能 |
| 老板 / 平台管理员 | `owner` | `tenants.quota_limit`（通常 -1 不限） | 能 |

关键约定：

1. **访客归属平台租户**：`POST /api/auth/signup` 用 `PLATFORM_ADMIN_EMAILS` 第一个账号的
   `tenantId` 作为归属租户，这样访客直接复用公司配好的 AI 线路与提示词，不必自建租户。
2. **额度按人算**：`utils/quota.ts` 是唯一入口。`getQuota` / `assertQuota` / `consumeQuota`
   三个函数，`role === 'member'` 走 users 表，其余走 tenants 表。**不要在路由里自己写扣减 SQL**。
3. **记录隔离**：`/api/generations` 列表与详情对 member 追加 `userId` 过滤，
   否则访客能按 id 猜到别人的生成结果。
4. **注册必须先验证邮箱**：`POST /api/auth/send-code` 发 6 位码（10 分钟、60 秒冷却、
   1 小时 5 次、单个码最多错 5 次），`POST /api/auth/signup` 校验并消费。
   邮箱已注册时 send-code 直接返回 409「请直接登录」，不做静默成功。
5. **邮件服务在后台配**：`/admin/settings/mail`（页面：设置 → 邮件服务）。
   配置存 `system_config` 的 `mail.smtp_*`，密码用 `encrypt()` 加密存 `mail.smtp_pass_enc`。
   优先级：数据库 > 环境变量 `SMTP_*`。改完调 `invalidateMailCache()` 立即生效。
6. **没配 SMTP 时的行为**：生产环境 `send-code` 返回 503 并提示去后台配置；
   本地 `NODE_ENV=development` 才把验证码回显在接口里（`devCode`），
   **绝不能让 devCode 出现在生产响应里**。
7. **不能直接登录**：官网 `/login` 只提供「登录」和「注册」两个 Tab，没有默认账号提示、
   没有游客直通。后台登录页 `/admin/login` 仍然独立存在，只给内部账号用。

### 4.5 邮件服务自检

改完邮件相关代码，按这个顺序验：

```bash
# 1. 后台存配置（假主机即可，验证接口通不通）
curl -X POST http://127.0.0.1:3001/api/admin/settings/mail \
  -H "x-access-token: <admin token>" -H "Content-Type: application/json" \
  -d '{"host":"smtp.qq.com","port":587,"user":"a@b.com","pass":"授权码","from":"a@b.com"}'

# 2. 读回来确认密码不回显
curl http://127.0.0.1:3001/api/admin/settings/mail -H "x-access-token: <admin token>"

# 3. 发一次码；配错主机时应返回 502 + 具体原因，不能是 500
curl -X POST http://127.0.0.1:3001/api/auth/send-code \
  -H "Content-Type: application/json" -d '{"email":"probe@example.com"}'
```

验完**务必删掉假的 `mail.*` 配置**（`DELETE FROM system_config WHERE key LIKE 'mail.%'`），
否则发布会把这套错配置带到线上。

---

## 5. 发布流程（唯一正确方式）

1. **做发布前快照**：停掉本地后端 → `cd backend && npm run db:checkpoint` → 把 `storage/inlook.db`
   拷一份到工作区根 `_backups/inlook-before-deploy-<时间戳>.db`。线上若有新内容，先到后台
   「设置 → 备份」导出一份拉回本地，再执行本步。
2. **合并数据库**：确认 WAL 已清空（checkpoint 后 `-wal`/`-shm` 应消失），主库自带全部数据。
3. **构建前端**（需后端在跑，构建时会抓文案与文章快照）：
   ```bash
   cd yingnuoke-ai-site && npm run build
   ```
4. **同步产物**：`cd ../backend && npm run sync:site`。
5. **发布**：调用发布工具，`directory` 指向 `backend`，
   `language=node`、`startCmd="npx tsx src/index.ts"`、`domainPrefix="yingnuoke-site"`、
   `userAskedToPublish=true`（用户当轮明确要求发布时才设）。
6. **验证**：`/api/health`、`/status`、后台登录、内容接口各打一次。

发布前先清理不属于线上目录的东西：数据库备份放 `_backups/`，历史 PG/Redis 编排放
`_legacy-backend/`，预检会因 `postgres://` / `redis://` 字样拒绝发布。

---

## 6. 已知环境与工具坑

- **不要用 `fs.rmSync(recursive)` 或 `fs.cpSync`**：当前运行环境会拦截递归删除，进程静默退出（exit 127）。
  `sync-site.mjs` 用逐文件 `copyFileSync` 绕过。
- **`trustProxy: true` 必须开**：反代后面不开会让全站共用一个 IP 的 300 次/分限流额度。
- **出图超时**：单线路 60 秒（`ai-gateway/index.ts`），超时切备用；MOSS 偶发卡住，
  用户觉得慢时建议把 Qwen 设为主线路。
- **监控/诊断**：`/api/_diag/self` 只读返回 pid、密钥哈希、Cookie 名，用于排查代理改写头的问题。
- **本地服务会常驻**：`npm run dev` 不会自己退出，后台任务列表里显示已运行很久是正常的；
  重复启动只会抢端口、不会加速。

---

## 7. 验收清单（改完代码自检）

- [ ] `npm run typecheck` 与 `npx tsc -b` 都通过
- [ ] 发布前快照已生成：`_backups/` 里有一份带时间戳的 `inlook.db`，且 checkpoint 后 `-wal` 已清空
- [ ] `node scripts/smoke.mjs` 全绿
- [ ] 改了内容相关代码再跑 `npm run test:site`
- [ ] 线上改动：发布后实际登录后台保存一次，确认没有 403 拦截页
- [ ] 涉及生成：跑一次异步提交 + 轮询，确认返回的是 `/static/` 地址而非厂商临时链接
- [ ] 涉及文案：确认前台刷新后能看到新值，且不是重新构建才生效
- [ ] 涉及线上鉴权：确认用的是 Cookie，不是 Authorization
- [ ] 涉及注册/额度：先用新邮箱走一遍 发码 → 注册 → `/account` 看额度 3 次 →
      用满后真实生成返回 403 `QUOTA_EXCEEDED` → 用 member 令牌打 `/api/admin/*` 应 403
- [ ] 涉及邮件：确认生产响应里**没有** `devCode` 字段；验完删掉假的 `mail.*` 配置

---

## 8. 与人沟通的风格

- 用大白话，不堆术语；解释「为什么会这样」比只说「已修复」更有用。
- 出问题时先复现、定位到具体请求或字段，再动手改；不要凭猜测改一堆。
- 改完给出可验证的路径或命令，让用户自己能确认结果。
- 涉及删除、覆盖、轮换密钥、发布上线等不可逆动作，先说明影响再执行。
