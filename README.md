# 英诺克 AI 官网（Inlook）

企业 AI 官网 + AI 创作平台。前后端同域部署，单端口起服务，零外部依赖（SQLite），不需要 Docker、PostgreSQL 或 Redis。

## 功能

- **官网**：首页、业务、案例、资讯、关于、团队、联系，文案走「默认值 + 后台覆盖值」合并，改文案不用重新构建
- **AI 创作**：文生图 / 图生图 / 文生视频等能力，异步任务 + 轮询，厂商临时链接自动转存为 WebP
- **访客注册**：邮箱验证码注册，注册即登录，额度按人计算（默认 3 次）
- **管理后台**：线路管理、提示词灰度、内容编辑、文章、素材库、线索、日志、告警、备份
- **AI 网关**：多线路加权分流、四态熔断、失败自动切备用、调用记账

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | React 19 + Vite + Tailwind CSS + HashRouter，构建产物内联为单文件 HTML |
| 后端 | Fastify + TypeScript + Drizzle ORM |
| 数据库 | SQLite（better-sqlite3，WAL 模式） |
| 鉴权 | JWT，线上通过 HttpOnly Cookie 下发 |
| 邮件 | nodemailer（SMTP 配置可存数据库，AES-256-GCM 加密保存） |

## 目录

```
backend/                 Fastify 后端，同时托管前端产物
  src/
    routes/              公开接口、鉴权、生成、后台
    services/            内容合并、AI 网关、邮件、验证码、素材、备份
    db/                  schema、迁移、种子数据
    utils/               加密、额度、错误、审计
  scripts/               冒烟测试、网站测试、数据拉取、密钥轮换

yingnuoke-ai-site/       官网前端（React）
  src/
    pages/               页面
    admin/               后台页面与 API 客户端
    components/          组件
    content/             文案默认值

docs/                    使用说明（前端怎么看 / 后端怎么看 / 怎么测试）
memory-bank/             项目记忆：架构、状态、修复日志
agent.md                 开发规则与发布流程
```

## 本地启动

```bash
# 后端
cd backend
npm install
cp .env.example .env        # 按需填写；不填也能起来，密钥会缺失告警
npm run db:push             # 建表（幂等）
npm run seed                # 种子数据，会打印一次随机管理员密码
npm run dev                 # http://localhost:3001

# 前端（开发模式，热更新）
cd yingnuoke-ai-site
npm install
npm run dev                 # http://localhost:5173
```

生产形态是「前端构建成单文件 → 后端托管」：

```bash
cd yingnuoke-ai-site && npm run build
cd ../backend && npm run sync:site
npm run dev                 # 访问 http://localhost:3001
```

## 环境变量

见 `backend/.env.example`，关键项：

| 变量 | 说明 |
|---|---|
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | 令牌签名密钥，至少 32 位随机串 |
| `ENCRYPTION_KEY` | 64 位 hex，用于加密站内保存的厂商 API Key |
| `DATABASE_FILE` | SQLite 文件路径 |
| `STORAGE_DIR` | 上传文件与备份目录 |
| `PLATFORM_ADMIN_EMAILS` | 平台管理员邮箱，逗号分隔 |
| `SMTP_*` | 注册验证码与告警邮件 |

> 真实 `.env`、`storage/` 数据目录、`_backups/` 均已在 `.gitignore` 中排除，不会进入仓库。

## 测试

```bash
cd backend
npm run typecheck
npm run smoke        # 接口冒烟
npm run test:site     # 官网接口回归
```

## 许可证

内部项目，未开源授权。代码仅供学习参考，不提供任何担保。
