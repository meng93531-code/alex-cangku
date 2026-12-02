# 英诺克 AI 官网 · Inlook

企业 AI 官网 + AI 创作平台。访客用邮箱注册后即可在线生成图像，内容与运营数据由后台统一管理。

前后端同域、单端口起服务、零外部依赖：数据库就是项目目录里的一个 SQLite 文件，不需要 Docker、PostgreSQL 或 Redis。

---

## 目录

- [功能概览](#功能概览)
- [技术栈](#技术栈)
- [系统架构](#系统架构)
- [目录结构](#目录结构)
- [快速开始](#快速开始)
- [配置说明](#配置说明)
- [账号与额度模型](#账号与额度模型)
- [接口概览](#接口概览)
- [测试](#测试)
- [部署](#部署)
- [数据与备份](#数据与备份)
- [常见问题](#常见问题)
- [许可证](#许可证)

---

## 功能概览

**对外官网**

- 首页、业务、案例、资讯、关于、团队、联系七个板块，路由基于 Hash，静态托管友好
- 文案采用「代码内默认值 + 后台覆盖值」合并，运营改文案不需要重新构建发布
- 案例与资讯走同一个文章体系，支持详情页与富文本

**AI 创作**

- 文生图、图生图等能力，提交后返回任务 ID，前端轮询取结果
- 厂商返回的临时链接会自动转存为 WebP 落到本地存储，避免链接过期失效
- 提交前做规则快筛与结构化隔离，拦截明显越界的提示词
- 按平台自动选择画幅（小红书 3:4、抖音 9:16、公众号 2.35:1、电商 1:1、官网 16:9 等），也可由调用方显式指定

**访客账号**

- 邮箱验证码注册，注册成功即登录，无需二次跳转
- 额度按人计算（默认赠送 3 次），用尽后由管理员调整
- 支持修改称呼、修改密码、查看最近生成记录

**管理后台**

- 线路管理：多厂商 API 线路的增删改、权重、启停、连通性自检
- 提示词管理：按节点维护提示词，支持灰度与版本回滚
- 内容管理：官网各板块文案在线编辑，保存即生效
- 文章、素材库、线索、操作日志、告警、备份
- 成员管理：查看注册用户、调整额度、禁用账号

**AI 网关**

- 多线路加权分流，四态熔断（关闭 / 打开 / 半开 / 强制）
- 主线路失败自动切备用，调用过程逐条记账，便于排查与对账

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | React 19、Vite、TypeScript、Tailwind CSS、React Router（HashRouter） |
| 后端 | Fastify 5、TypeScript、Drizzle ORM、Zod 校验 |
| 数据库 | SQLite（better-sqlite3，WAL 模式），可选 PGlite |
| 鉴权 | JWT，线上通过 HttpOnly Cookie 下发，前端不接触令牌 |
| 邮件 | nodemailer，SMTP 参数可存数据库并以 AES-256-GCM 加密 |
| 图像处理 | sharp（转码、压缩、WebP） |
| 运行时 | Node.js 20+ |

## 系统架构

```
                     ┌──────────────────────────────┐
   浏览器  ──────────▶│  Fastify (:3001)             │
                     │  ├── /           前端静态产物 │
                     │  ├── /api/auth   注册 / 登录  │
                     │  ├── /api/generate  创作任务  │
                     │  ├── /api/admin  管理后台     │
                     │  └── /static     上传与产物   │
                     └───────┬──────────────┬───────┘
                             │              │
                    ┌────────▼───────┐  ┌───▼──────────────┐
                    │ SQLite (WAL)   │  │ AI 网关           │
                    │ 用户/内容/任务 │  │ 加权·熔断·切备用  │
                    └────────────────┘  └───┬──────────────┘
                                            │
                              ┌─────────────▼─────────────┐
                              │ 多家模型厂商 HTTP 接口     │
                              └───────────────────────────┘
```

前端构建后会内联成单个 HTML 文件，由后端在 `/` 直接托管。因此生产环境只有一个进程、一个端口，不存在跨域问题。

## 目录结构

```
backend/                    Fastify 后端，同时托管前端产物
  src/
    routes/                 公开接口、鉴权、生成、后台、文章、联系
    services/
      ai-gateway/           线路调度、熔断、厂商适配、提示词模板
      storage/              上传与产物落盘
      notification/         飞书 / 钉钉 / 邮件告警
      *.ts                  内容合并、邮件、验证码、素材、备份、文章
    db/                     schema、迁移、种子、提示词同步
    utils/                  加密、额度、错误码、审计
  scripts/                  冒烟测试、站点回归、数据清理、密钥轮换
  public/                   前端构建产物落点（不入库）
  storage/                  数据库、上传文件、备份（不入库）

yingnuoke-ai-site/          官网前端（React + Vite）
  src/
    pages/                  前台页面（首页、业务、案例、资讯、账号、登录…）
    admin/                  后台页面与 API 客户端
    components/             通用组件与创作演示组件
    content/                文案默认值

docs/                       使用说明：前端、后端、测试
memory-bank/                项目记忆：架构决策、状态、修复日志
agent.md                    开发规则与发布流程
```

## 快速开始

### 环境要求

- Node.js **20 或更高**
- npm 9+
- 无需数据库服务，无需 Docker

### 本地开发

```bash
# 1. 后端
cd backend
npm install
cp .env.example .env          # 见下方「配置说明」，密钥务必自己生成
npm run db:push               # 建表，幂等，可重复执行
npm run seed                  # 写入种子数据，会打印一次随机管理员密码，请立即保存
npm run dev                   # http://localhost:3001

# 2. 前端（另开一个终端，带热更新）
cd yingnuoke-ai-site
npm install
npm run dev                   # http://localhost:5173
```

前端开发服务器已配置代理，接口请求会转发到 `3001`。

### 单端口生产模式

正式形态是把前端打进后端，只跑一个进程：

```bash
cd yingnuoke-ai-site
npm run build                 # 生成单文件 HTML

cd ../backend
npm run sync:site             # 复制到 backend/public
npm run build
npm start                     # 访问 http://localhost:3001
```

## 配置说明

### 环境变量

复制 `backend/.env.example` 为 `backend/.env` 后按需填写。**已存在的系统环境变量优先于 `.env` 文件**，容器部署时可直接注入。

| 变量 | 必填 | 说明 |
|---|---|---|
| `PORT` / `HOST` | 否 | 默认 `3001` / `0.0.0.0` |
| `DATABASE_FILE` | 是 | SQLite 文件路径，默认 `./storage/inlook.db` |
| `JWT_SECRET` | 是 | 访问令牌签名密钥，≥ 32 位随机串 |
| `JWT_REFRESH_SECRET` | 是 | 刷新令牌签名密钥，与上者不同 |
| `JWT_ACCESS_TTL` / `JWT_REFRESH_TTL` | 否 | 默认 `2h` / `7d` |
| `ENCRYPTION_KEY` | 是 | 64 位 hex，用于加密库中保存的厂商 API Key |
| `PLATFORM_ADMIN_EMAILS` | 否 | 平台管理员邮箱，逗号分隔，可跨租户查看 |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | 否 | 注册验证码与告警邮件；也可在后台「设置 → 邮件服务」填写 |
| `ALERT_EMAIL_TO` | 否 | 告警收件地址 |
| `FEISHU_WEBHOOK_URL` / `DINGTALK_WEBHOOK_URL` | 否 | 群机器人告警 |
| `CORS_ORIGIN` | 否 | 仅本地 vite 开发需要，线上同域可留空 |
| `STORAGE_DIR` | 否 | 上传与备份根目录，默认 `./storage` |
| `MAX_UPLOAD_MB` | 否 | 单文件上限，默认 `50` |
| `SIGNUP_CODE_FALLBACK` | 否 | 过渡开关，见下节 |

### 生成密钥

不要使用示例值。可用下面命令各生成一份：

```bash
# JWT 密钥
openssl rand -base64 48
openssl rand -base64 48

# ENCRYPTION_KEY（64 位 hex）
openssl rand -hex 32
```

`ENCRYPTION_KEY` 一旦更换，库中已加密的厂商 API Key 将无法解密，需要用 `backend/scripts/rotate-key.mjs` 重新加密存量密文。

### 邮件与注册验证码

注册走邮箱验证码：有效期 10 分钟，同一邮箱 60 秒内只能发一次，每小时上限 5 次，单个验证码最多试错 5 次，库中只存哈希。

**如果还没配好 SMTP**，可以临时设置：

```bash
SIGNUP_CODE_FALLBACK=true
```

此时接口会把验证码直接返回给前端，页面自动填入并标注「测试模式」，注册流程能跑通。**正式对外开放前必须关掉这个开关并配好 SMTP**，否则任何人都能拿到验证码。

## 账号与额度模型

| 角色 | 额度来源 | 可见范围 |
|---|---|---|
| `member`（访客自助注册） | 个人字段 `quota_limit` / `quota_used` | 仅自己的生成记录 |
| `owner` / `admin`（内部账号） | 所属租户额度 | 本租户全部数据 |
| 平台管理员（`PLATFORM_ADMIN_EMAILS`） | — | 跨租户查看与调额 |

注册默认赠送 3 次。额度检查和扣减在提交任务时完成，失败任务不扣减。后台「成员管理」可逐个调整。

内部账号不要走官网注册入口——注册一律落为 `member`。内部账号由 `npm run seed` 或 `backend/scripts/ensure-admin.mjs` 创建。

## 接口概览

所有接口返回 JSON，鉴权失败为 `401`，权限不足为 `403`。

| 方法 | 路径 | 说明 |
|---|---|---|
| `POST` | `/api/auth/send-code` | 发送邮箱验证码 |
| `POST` | `/api/auth/signup` | 邮箱注册，成功返回 `201` 并下发 Cookie |
| `POST` | `/api/auth/login` | 登录 |
| `POST` | `/api/auth/refresh` | 刷新令牌 |
| `POST` | `/api/auth/logout` | 退出登录 |
| `GET` | `/api/auth/me` | 当前用户与剩余额度 |
| `PATCH` | `/api/auth/profile` | 修改称呼 |
| `POST` | `/api/auth/change-password` | 修改密码 |
| `POST` | `/api/generate` | 提交创作任务，返回任务 ID |
| `GET` | `/api/generations/:id` | 查询单个任务结果 |
| `GET` | `/api/generations` | 我的生成记录（访客仅本人） |
| `GET` | `/api/usage` | 用量统计 |
| `GET` | `/api/content/*` | 官网文案（默认值 + 覆盖值） |
| `GET` | `/api/articles/*` | 文章列表与详情 |
| `POST` | `/api/contact` | 提交联系表单 |
| `*` | `/api/admin/*` | 后台接口，需要 `admin` 及以上角色 |

## 测试

```bash
cd backend
npm run typecheck        # 类型检查
npm run smoke            # 接口冒烟（需要 SMOKE_PASSWORD 环境变量）
npm run test:site         # 官网接口回归
```

冒烟脚本不会内置密码，运行前请设置：

```bash
SMOKE_PASSWORD='你的管理员密码' npm run smoke
```

前端：

```bash
cd yingnuoke-ai-site
npm run lint
npm run build            # 构建同时会做类型检查
```

## 部署

单端口部署，任何能跑 Node 的环境都可以：

```bash
# 构建
cd yingnuoke-ai-site && npm ci && npm run build
cd ../backend && npm ci && npm run sync:site && npm run build

# 启动（示例，实际按你的进程管理器来）
NODE_ENV=production node dist/index.js
```

注意事项：

- `storage/` 必须落在**持久化磁盘**上，否则重启会丢数据和上传文件
- 反向代理需要放行 Cookie，并把请求体上限调到与 `MAX_UPLOAD_MB` 匹配
- 首次部署记得跑 `npm run db:push` 和 `npm run seed`
- 重新发布代码**不会覆盖**线上数据库，数据与代码是分离的

## 数据与备份

全部数据在 `backend/storage/` 下：

```
storage/
  inlook.db          主库（WAL 模式，同目录会有 -wal / -shm）
  uploads/           用户上传
  outputs/           生成产物（WebP）
  backups/           后台「备份」功能产生的快照
```

备份建议：

```bash
cd backend
npm run db:checkpoint     # 把 WAL 合并回主库，保证快照一致
cp storage/inlook.db backups/inlook-$(date +%Y%m%d).db
```

后台也提供一键备份与恢复，恢复前会自动快照当前库。

## 常见问题

**打开页面提示找不到？**
前端用 HashRouter，地址形如 `/#/services`。如果服务器开了强制 HTTPS 或路径重写，确认根路径直接返回前端 HTML。

**改了后台文案，前台没变化？**
文案读取的是「默认值 + 覆盖值」的合并结果，浏览器的 HTML 缓存可能还在。硬刷新（Ctrl/Cmd + Shift + R）即可。

**注册时收不到验证码？**
先看后台「设置 → 邮件服务」里的 SMTP 是否配置正确，那里有「发送测试邮件」按钮。没配 SMTP 时用 `SIGNUP_CODE_FALLBACK=true` 可临时跑通。

**访客登录后台被踢出？**
这是设计如此。后台只认 `owner` / `admin`，访客账号登录会被拒绝并提示。内部账号不要通过官网注册创建。

**厂商接口报错怎么排查？**
后台「日志」有逐条调用记录，「线路管理」可对单条线路做连通性自检，「告警」会记录熔断事件。

## 许可证

内部项目，未开源授权。代码仅供学习参考，不提供任何担保。

仓库中不包含任何真实密钥、数据库文件或用户数据，`.env` 与 `storage/` 已在 `.gitignore` 中排除。自行部署时请重新生成全部密钥。
