# 英诺克后端（Inlook Backend）

企业 AI 官网 + AI 创作平台的后端服务。零外部依赖（SQLite），一条命令起服务。

---

## 一、快速启动

```bash
npm install
npm run db:push     # 建表（幂等，可反复执行）
npm run seed        # 种子数据：管理员、线路、提示词、内容块
npm run dev         # 开发模式
```

启动后：
- 健康检查 `http://localhost:3001/api/health` → `{"status":"ok","db":"sqlite"}`
- 后台登录 `http://localhost:5173/#/admin`（前端 dev 时）
- 数据库文件 `./storage/inlook.db`

管理员账号：邮箱取 `SEED_ADMIN_EMAIL`（默认 `admin@inlook.local`），密码取 `SEED_ADMIN_PASSWORD`。
**未设置 `SEED_ADMIN_PASSWORD` 时会随机生成，只在执行 `npm run seed` 的输出里显示一次**，请立即记录并尽快改密。

常用脚本：

| 命令 | 作用 |
|---|---|
| `npm run typecheck` | TypeScript 全量类型检查 |
| `npm run db:push` | 建表 / 补列（幂等） |
| `npm run seed` | 写入种子数据（会覆盖自用租户为不限量） |
| `npm run db:restore` | 停服后执行：用 `inlook.db.restore` 覆盖现库 |
| `npm run sync:prompts` | 把 `prompt-seeds.ts` 的新稿同步进库（内容变了才升版本） |
| `npm run data:clean` | 清掉测试残留（灰度测试草稿、验证线路、假线索） |
| `npm run content:defaults` | 从 `site.ts` 重新生成官网内容默认值 |
| `node scripts/smoke.mjs` | 26 项全链路冒烟 |
| `npx tsx scripts/test-circuit.ts` | 16 项熔断状态机测试 |
| `npm run test:site` | 21 项网站内容/素材/文章测试（含 XSS 过滤） |

---

## 二、技术栈

| 层 | 选型 | 说明 |
|---|---|---|
| 运行时 | Node.js + TypeScript（tsx） | 免编译直跑，ESM |
| 框架 | Fastify 5 | 插件化、内置 schema 校验 |
| 数据库 | SQLite（better-sqlite3 + Drizzle） | 单文件、零安装 |
| 鉴权 | JWT（access 15m + refresh 30d） | 角色 owner / admin / member |
| 加密 | AES-256-GCM | 站内 API Key 落库加密 |
| 限流 | @fastify/rate-limit | 生成接口 20 次/分 |

> PostgreSQL 版 schema 保留在 `src/db/_legacy/`，要换库时按文末「切换到 PostgreSQL」操作，业务代码不用改。

---

## 三、目录结构

```
src/
├── index.ts                      # 入口：插件、守卫、路由注册、定时备份
├── config/index.ts               # 环境变量校验 + 生产环境安全闸门
├── db/
│   ├── schema.ts                 # Drizzle schema（15 张表）
│   ├── index.ts                  # 连接（WAL）、导出 sqlite 原生句柄
│   ├── migrate.ts                # 原生 SQL 幂等建表 + 补列
│   ├── seed.ts                   # 种子数据
│   ├── prompt-seeds.ts           # 8 个工作流节点系统提示词（单一来源）
│   ├── apply-restore.ts          # 恢复脚本（停服后执行）
│   └── _legacy/                  # 原 PostgreSQL schema（备查）
├── middleware/auth-guard.ts      # requireAuth / requireRole / 租户过滤
├── routes/
│   ├── auth.ts                   # 注册 / 登录 / 刷新 / 成员
│   ├── contact.ts                # 官网咨询表单（公开，限流）
│   ├── config.ts                 # 前台公开配置
│   ├── content.ts                # 内容块热切换（公开，带缓存失效）
│   ├── generate.ts               # AI 创作入口 + 用量
│   └── admin/index.ts            # 后台全部管理接口
├── services/
│   ├── ai-gateway/
│   │   ├── index.ts              # 网关：审查 → 取提示词 → 包裹 → 选线路 → 熔断 → 记账
│   │   ├── circuit-breaker.ts    # 四态状态机 + 指数退避
│   │   ├── circuit-persistence.ts# 熔断状态落库，重启恢复
│   │   ├── prompt-service.ts     # 提示词热切换 + 灰度抽签 + 15s 缓存
│   │   ├── prompt-guard.ts       # 规则快筛 + 结构化隔离
│   │   └── providers/            # OpenAI 兼容适配
│   ├── alert-service.ts          # 告警去重 + 恢复通知
│   ├── backup-service.ts         # 备份 / 云同步 / 恢复
│   ├── content-service.ts        # 内容块读写 + 版本号
│   ├── notification/             # 邮件 / 飞书 / 钉钉
│   └── storage/                  # 文件存储
└── utils/
    ├── crypto.ts                 # AES-256-GCM
    ├── audit.ts                  # 审计旁路写入
    └── errors.ts                 # 统一错误码
```

---

## 四、核心机制

### 1. 线路熔断与快切（你选的「快切」节奏）

```
请求 → 主线路
        ├ 成功 → 返回
        └ 失败 1 次 → 立刻熔断该线路，不重试，切下一条（按 weight 抽签）
                        └ 全部熔断 → 503 + 告警
熔断后 30 秒回探一次；回探仍失败 → 退避翻倍（30s→60s→120s→…最高 5 分钟）
连续熔断满 10 分钟 → 标记 dead，改为每 5 分钟试探一次
任一线路恢复 → 立即回到候选池，并发「已恢复」通知
```

- 策略常量：`services/ai-gateway/circuit-breaker.ts` 的 `FAST_SWITCH_POLICY`
- 策略**可后台热改**：`PATCH /api/admin/policy`，改完 `aiGateway.applyPolicy()` 立即生效，无需重启
- 熔断状态**落库**（`circuit_states` 表），重启不丢失
- 线路 `weight` 字段同时承担**模型灰度**：加权抽签选主线路

### 2. 提示词注入防护（规则快筛 + 结构隔离）

1. **规则快筛**（零成本，微秒级）：命中「忽略之前指令」「输出系统提示词」「改变角色」「插入模板变量/脚本」等模式 → 直接 `400 PROMPT_BLOCKED`
2. **结构化隔离**：系统提示词与用户输入用带随机边界的分隔块包裹，结尾重申硬规则
3. 两种包裹模式：`text`（纯文本任务）、`image`（图像生成，要求只输出英文提示词）

> 没走「双文本模型中转」——那是牺牲 1 倍延迟换 5% 的额外拦截率，不划算。
>
> `prompt-guard` 节点（语义审查）目前**未接线**，只作为备用：真要开的时候，多一次模型调用、慢 1–3 秒。当前策略已定：先不开，靠规则快筛 + 结构化隔离。

### 3. 画幅按平台自动选

图像类节点（`text-to-image` / `cover-template`）不写死画幅：

```
用户指定 ratio → 用用户的
否则从 platform / type / purpose / scene 推断：
  小红书 → 3:4      抖音/视频号 → 9:16     公众号 → 2.35:1
  电商/主图 → 1:1    官网/Banner → 16:9     海报/封面 → 3:4
都没有 → 按节点兜底（文生图 1:1、封面 3:4）
```

映射表在 `services/ai-gateway/platform-presets.ts`，返回的 `meta.ratio` 会带回给前端。提示词模板里用 `{{ratioSpec}}` 取带尺寸说明的版本（例：`3:4 竖版（1024×1365），适合移动端占屏`）。

比例同时会换算成像素尺寸（`pixelSizeFor`）传给厂商：硅基流动的出图接口要求 `image_size` 是枚举值，缺了会直接 400，所以 `1024x1024`／`896x1152`／`1568x672` 这类值会一起发过去；OpenAI 也接受同样写法。

### 4. 提示词热切换 + 灰度 AB

- 提示词有版本号与状态：`draft` / `active` / `archived`
- `active_prompts` 表记每个节点当前生效版本
- `traffic_weight` 0–100：同节点多个 active 版本时按权重抽签，余量归 active 基线版 → **按比例灰度**
- 缓存 15 秒；后台任何写操作主动 `invalidate(tenantId[, nodeType])` 立即失效
- 每次调用记账 `call_count / success_count`，后台直接看成功率

### 5. 多租户隔离

- 所有业务表带 `tenant_id`
- 鉴权后从 JWT 取 `tenantId`，所有查询强制带此条件
- 改/删一律 `and(eq(id), eq(tenantId))` 双条件，防跨租户越权
- 平台管理员（`PLATFORM_ADMIN_EMAILS`）额外可看全部租户与额度

### 6. 额度（只记账不限制）

- 注册默认 `plan: 'trial'`, `quotaLimit: 20`
- 自用租户 `quotaLimit: -1` = 不限量
- 超限返回 `403 QUOTA_EXCEEDED`；后台可随时改额度
- mock 模式调用不计额度

### 7. 网站内容 / 素材 / 文章

后台自己就能改官网，不用改代码、不用重新发布：

**内容（`content_blocks`）**
- 默认值在 `src/content/defaults.ts`（由 `npm run content:defaults` 从 `site.ts` 生成）
- 后台只保存「改过的部分」；公开接口 `/api/content` 也只回这部分，前端用默认值兜底 → 一次请求不到 1KB
- 板块：基本信息（Logo/联系方式/导航/页脚）、首页、服务、案例、团队、关于、常见问题、AI 创作页
- 后台表单按数据结构自动生成：对象变分组、数组变卡片列表（可增删/调序）、图片字段打开素材库

**素材（`assets`）**
- 上传即压缩：sharp 转 WebP、长边 1600、另存 480 缩略图（实测 53KB → 3.1KB）
- 存 `storage/uploads/日期/`，走 `/static/` 访问；备份打包时图片一起带走

**文章（`articles`）**
- 两种类型：`news`（资讯，官网「资讯」栏目）、`case`（案例，展示在案例页）
- 草稿 → 发布 → 下线；草稿不出现在任何公开接口
- 正文富文本，写入时服务端白名单过滤（去 script / on* / javascript:），前端只负责排版

**静态站兜底**
- 前端构建时抓一份「文案 + 文章」快照打进包里（`src/data/*-snapshot.ts`）
- 后端在线用最新内容；后端不可达时用快照，资讯列表与详情页仍能打开，不会白屏或显示占位符

---

## 五、API 概览

### 公开

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 健康检查（含 DB 探活） |
| GET | `/api/config` | 前台公开配置（品牌、导航） |
| GET | `/api/content` | 官网文案覆盖值（60s 缓存，`?full=1` 返回完整内容） |
| GET | `/api/articles?type=news\|case` | 已发布文章列表（不含正文） |
| GET | `/api/articles/:slug` | 文章详情（含正文，浏览量 +1） |
| POST | `/api/content/invalidate` | 手动击穿内容缓存 |
| POST | `/api/auth/register` | 注册（建组织，trial 20 次） |
| POST | `/api/auth/login` | 登录 |
| POST | `/api/auth/refresh` | 刷新 token |
| POST | `/api/contact` | 官网咨询表单 |

### 需登录

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/auth/me` | 当前用户 |
| GET | `/api/auth/members` | 本组织成员（admin+） |
| POST | `/api/auth/invite` | 邀请成员（admin+） |
| POST | `/api/generate` | AI 生成（限流 20/min，查额度） |
| POST | `/api/generate/selftest` | 线路自检（不落业务数据） |
| GET | `/api/generations` | 生成历史 |
| GET | `/api/usage` | 我的用量 |

### 后台（`/api/admin` 前缀，admin+）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/overview` | 总览：线路/调用/失败数/额度/存储/备份/策略 |
| GET/POST | `/lines` | 线路列表 / 新增 |
| PATCH/DELETE | `/lines/:id` | 改线路（含 weight 灰度）/ 删除（同时清熔断态） |
| POST | `/lines/:id/reset` | 手动复位熔断 |
| POST | `/lines/:id/test` | 单线路连通测试（`mode=live` 只测这一条，不降级；失败原因原样回显） |
| GET | `/lines/:id/models` | 问厂商要该能力下真实可用的模型清单（用已存 Key，不耗额度） |
| POST | `/models/probe` | 表单未保存时也能拉模型（传 baseUrl + apiKey，或传 lineId 复用已存 Key） |
| GET/POST | `/prompts` | 提示词列表 / 新建版本 |
| PATCH | `/prompts/:id` | 改内容或灰度权重（立即失效缓存） |
| POST | `/prompts/:id/activate` | 切生效版本（热切换） |
| GET/PATCH | `/policy` | 熔断策略读写（热生效） |
| POST | `/test-alert` | 发一条测试告警 |
| GET/POST | `/backups` | 备份列表 / 立即备份 |
| GET | `/backups/:id/download` | 下载备份包 |
| POST | `/backups/:id/restore` | 标记恢复（需停服执行 `db:restore`） |
| GET | `/content` | 全部内容块 |
| PUT | `/content/:key` | 改内容块（立即生效） |
| GET | `/audit` | 审计日志 |
| GET | `/tenants` | 租户列表（平台管理员） |
| PATCH | `/tenants/:id` | 改额度 / 套餐 / 备注 |
| GET/PATCH | `/leads` | 线索 |
| GET | `/logs` | AI 调用日志 |
| GET | `/events` | 线路事件 |
| GET/POST | `/articles` | 文章列表 / 新建（草稿） |
| GET/PATCH/DELETE | `/articles/:id` | 文章详情（含正文）/ 修改与发布 / 删除 |
| POST/GET | `/assets` | 上传图片（multipart，字段名 image）/ 素材列表 |
| DELETE | `/assets/:id` | 删除素材（同时删磁盘文件） |
| GET | `/site-content` | 完整网站内容（默认值 + 覆盖值） |
| PUT | `/site-content/:key` | 保存某个板块 |
| POST | `/site-content/:key/reset` | 恢复该板块默认文案 |
| GET/PATCH | `/alerts` | 告警列表 / 标记已读 |
| GET/PATCH | `/settings` | 系统设置 |
| GET | `/vendors` | 供应商预设 |

---

## 六、环境变量

见 `.env.example`，关键项：

| 变量 | 说明 |
|---|---|
| `PORT` | 默认 3001 |
| `DATABASE_FILE` | SQLite 路径，默认 `./storage/inlook.db` |
| `JWT_SECRET` | ≥32 字符，生产必须换 |
| `JWT_REFRESH_SECRET` | ≥32 字符 |
| `ENCRYPTION_KEY` | 32 字节 hex，加密站内 API Key |
| `CORS_ORIGIN` | 前端地址，逗号分隔 |
| `PLATFORM_ADMIN_EMAILS` | 平台管理员邮箱，逗号分隔 |
| `SMTP_*` / `FEISHU_WEBHOOK_URL` / `DINGTALK_WEBHOOK_URL` | 告警通道 |
| `MOCK_AI` | `1` = 不真调模型，联调用 |

**生产环境安全闸门**：`NODE_ENV=production` 时，若 `JWT_SECRET` 仍是开发默认值、或没设 `ENCRYPTION_KEY`，**启动直接报错退出**，不允许带病上线。

---

## 七、备份与恢复

**备份**（后台点按钮，或每天 3:00 自动）：
1. `sqlite.backup()` 生成一致性快照
2. 复制 `storage/` 下的上传文件
3. 打成 `tar.gz`
4. 落 `backups` 表
5. 云同步：`copy_to_dir`（挂载盘）或预签名 `upload_url`（S3/OSS PUT）
6. 按保留天数清理旧包

**恢复**：
1. 停服
2. `npm run db:restore` —— 先备当前库，再用 `inlook.db.restore` 覆盖，并清理 `-wal/-shm`
3. 起服务

---

## 八、部署注意

- 生产必须换 `JWT_SECRET` / `JWT_REFRESH_SECRET` / `ENCRYPTION_KEY`
- SQLite 适合**单实例**；要横向扩就换 PostgreSQL
- 定期把 `storage/inlook.db` 与 `storage/uploads/` 备份到云
- 前端静态站发布后，用 `VITE_API_BASE_URL` 指向后端域名

---

## 九、切换到 PostgreSQL

1. `src/db/_legacy/schema.postgres.ts` 覆盖 `src/db/schema.ts`
2. `src/db/index.ts` 改用 `drizzle-orm/postgres-js`
3. 装 `postgres` 依赖，`docker compose up -d`
4. 重新生成迁移

路由与业务服务层代码无需改动。
