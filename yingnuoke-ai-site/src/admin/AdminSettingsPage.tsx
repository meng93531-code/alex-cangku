import { useEffect, useMemo, useState } from 'react'
import { adminApi, type AuditItem, type BackupItem, type TenantItem } from './api'
import type { AdminOverview } from './api'
import { useAuth } from './auth'
import { useToast } from '../components/Toast'

type Member = {
  id: string
  email: string
  name: string | null
  role: string
  isActive: boolean
  lastLoginAt: string | null
}

type Policy = AdminOverview['policy']

const fmtBytes = (n: number) => {
  if (!n) return '0 KB'
  if (n >= 1024 * 1024 * 1024) return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
  return `${Math.round(n / 1024)} KB`
}

const fmtTime = (v: string | null) => (v ? new Date(v).toLocaleString('zh-CN') : '—')

export default function AdminSettingsPage() {
  const [members, setMembers] = useState<Member[]>([])
  const [configs, setConfigs] = useState<{ key: string; value: unknown; description: string | null }[]>([])
  const [policy, setPolicy] = useState<Policy | null>(null)
  const [backups, setBackups] = useState<BackupItem[]>([])
  const [contentText, setContentText] = useState('')
  const [tenants, setTenants] = useState<TenantItem[]>([])
  const [audit, setAudit] = useState<AuditItem[]>([])
  const [busy, setBusy] = useState(false)
  const [mail, setMail] = useState({
    host: '',
    port: 587,
    user: '',
    pass: '',
    from: '',
    secure: false,
  })
  const [mailStatus, setMailStatus] = useState<{
    configured: boolean
    hasPassword: boolean
    source: string
  } | null>(null)
  const [mailTestTo, setMailTestTo] = useState('')
  const [backupTarget, setBackupTarget] = useState({
    copy_to_dir: '',
    upload_url: '',
    upload_token: '',
    retention_days: 30,
  })
  const { tenant, user } = useAuth()
  const { showToast } = useToast()

  const loadAll = () => {
    adminApi
      .settings()
      .then((r) => {
        setMembers(r.members as Member[])
        setConfigs(r.system)
        const target = r.system.find((c) => c.key === 'backup.target')?.value as
          | { copy_to_dir?: string; upload_url?: string; upload_token?: string; retention_days?: number }
          | undefined
        if (target) {
          setBackupTarget({
            copy_to_dir: target.copy_to_dir ?? '',
            upload_url: target.upload_url ?? '',
            upload_token: target.upload_token ?? '',
            retention_days: target.retention_days ?? 30,
          })
        }
      })
      .catch((e) => showToast(e instanceof Error ? e.message : '加载失败'))

    adminApi
      .mailSettings()
      .then((r) => {
        setMail({
          host: r.host,
          port: r.port,
          user: r.user,
          pass: '',
          from: r.from,
          secure: r.secure,
        })
        setMailStatus({ configured: r.configured, hasPassword: r.hasPassword, source: r.source })
      })
      .catch(() => {})

    adminApi.policy().then((r) => setPolicy(r.policy)).catch(() => {})
    adminApi.backups().then((r) => setBackups(r.items)).catch(() => {})
    adminApi.audit(30).then((r) => setAudit(r.items)).catch(() => {})
    adminApi
      .content()
      .then((r) => setContentText(JSON.stringify(r.blocks['site.config'] ?? {}, null, 2)))
      .catch(() => {})
    adminApi
      .tenants()
      .then((r) => setTenants(r.items))
      .catch(() => setTenants([]))
  }

  useEffect(() => {
    loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const savePolicy = async () => {
    if (!policy) return
    try {
      const r = await adminApi.updatePolicy(policy)
      setPolicy(r.policy)
      showToast('熔断策略已保存并立即生效')
    } catch (e) {
      showToast(e instanceof Error ? e.message : '保存失败')
    }
  }

  const saveMail = async () => {
    if (!mail.host.trim() || !mail.user.trim()) {
      showToast('SMTP 主机和账号必填')
      return
    }
    if (!mail.pass && !mailStatus?.hasPassword) {
      showToast('首次配置需要填写密码/授权码')
      return
    }
    setBusy(true)
    try {
      const r = await adminApi.saveMailSettings({
        host: mail.host.trim(),
        port: Number(mail.port) || 587,
        user: mail.user.trim(),
        pass: mail.pass || undefined,
        from: mail.from.trim() || undefined,
        secure: mail.secure,
      })
      setMailStatus((prev) => ({ configured: r.configured, hasPassword: true, source: prev?.source ?? 'db' }))
      setMail({ ...mail, pass: '' })
      showToast('邮件服务已保存，注册验证码可以正常发送了')
    } catch (e) {
      showToast(e instanceof Error ? e.message : '保存失败')
    } finally {
      setBusy(false)
    }
  }

  const testMail = async () => {
    const to = (mailTestTo || user?.email || '').trim()
    if (!to) {
      showToast('请先填写接收测试邮件的地址')
      return
    }
    setBusy(true)
    try {
      await adminApi.testMail(to)
      showToast(`测试邮件已发出，请查收 ${to}`)
    } catch (e) {
      showToast(e instanceof Error ? e.message : '发送失败')
    } finally {
      setBusy(false)
    }
  }

  const runBackup = async () => {
    setBusy(true)
    try {
      const r = await adminApi.createBackup()
      showToast(`备份完成：${r.filename}（${fmtBytes(r.sizeBytes)}）`)
      adminApi.backups().then((x) => setBackups(x.items))
    } catch (e) {
      showToast(e instanceof Error ? e.message : '备份失败')
    } finally {
      setBusy(false)
    }
  }

  const restore = async (item: BackupItem) => {
    if (!window.confirm(`确认用「${item.filename}」覆盖当前数据？恢复后需要重启后端服务。`)) return
    try {
      const r = await adminApi.restoreBackup(item.id)
      showToast(r.message)
    } catch (e) {
      showToast(e instanceof Error ? e.message : '恢复失败')
    }
  }

  const saveContent = async () => {
    try {
      const parsed = JSON.parse(contentText)
      await adminApi.updateContent('site.config', parsed)
      showToast('官网文案已更新，刷新官网即可看到')
    } catch (e) {
      showToast(e instanceof SyntaxError ? 'JSON 格式有误，请检查' : e instanceof Error ? e.message : '保存失败')
    }
  }

  const saveQuota = async (t: TenantItem, value: string) => {
    const quotaLimit = Number(value)
    if (!Number.isFinite(quotaLimit)) return
    try {
      await adminApi.updateTenant(t.id, { quotaLimit })
      showToast(`已把「${t.name}」的额度设为 ${quotaLimit < 0 ? '不限量' : quotaLimit}`)
      adminApi.tenants().then((r) => setTenants(r.items))
    } catch (e) {
      showToast(e instanceof Error ? e.message : '保存失败')
    }
  }

  const policyFields: { key: keyof Policy; label: string; hint: string; step: number }[] = useMemo(
    () => [
      { key: 'failureThreshold', label: '连续失败几次切备用', hint: '默认 1（快切）', step: 1 },
      { key: 'retryTimes', label: '同线路原地重试次数', hint: '默认 0（直接切）', step: 1 },
      { key: 'retryDelayMs', label: '重试间隔（毫秒）', hint: '默认 0', step: 100 },
      { key: 'recoveryIntervalMs', label: '熔断后回试间隔（毫秒）', hint: '默认 30000（30 秒）', step: 1000 },
      { key: 'deadThresholdMs', label: '多久判定失效（毫秒）', hint: '默认 600000（10 分钟）', step: 60000 },
      { key: 'deadProbeIntervalMs', label: '失效后探测间隔（毫秒）', hint: '默认 300000', step: 60000 },
      { key: 'maxBackoffMs', label: '退避上限（毫秒）', hint: '默认 300000', step: 60000 },
    ],
    [],
  )

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold text-ink-50">设置与运维</h1>
        <p className="mt-1 text-xs text-ink-500">组织信息、容错策略、备份、高级文案编辑与客户额度</p>
      </header>

      {/* 组织信息 */}
      <section className="rounded-card border border-ink-700 bg-white p-5">
        <h2 className="text-sm font-semibold text-ink-50">组织信息</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-ink-500">组织名称</dt>
            <dd className="mt-1 text-ink-50">{tenant?.name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">标识</dt>
            <dd className="mt-1 font-mono text-xs text-ink-300">{tenant?.slug ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">当前账号</dt>
            <dd className="mt-1 text-ink-50">{user?.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">角色</dt>
            <dd className="mt-1 text-ink-50">{user?.role}</dd>
          </div>
        </dl>
      </section>

      {/* 容错策略 */}
      <section className="rounded-card border border-ink-700 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink-50">容错与告警策略</h2>
            <p className="mt-1 text-xs text-ink-500">改完立即生效，不需要重启</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={() => adminApi.testAlert().then((r) => showToast(r.message)).catch((e) => showToast(e.message))}
            >
              发送测试告警
            </button>
            <button type="button" className="btn-primary text-xs" onClick={savePolicy} disabled={!policy}>
              保存策略
            </button>
          </div>
        </div>

        {policy && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {policyFields.map((f) => (
              <label key={f.key} className="block">
                <span className="text-xs text-ink-500">{f.label}</span>
                <input
                  type="number"
                  step={f.step}
                  value={policy[f.key]}
                  onChange={(e) => setPolicy({ ...policy, [f.key]: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950/40 px-3 py-2 font-mono text-xs text-ink-50 focus:border-accent-blue focus:outline-none"
                />
                <span className="mt-0.5 block text-[11px] text-ink-400">{f.hint}</span>
              </label>
            ))}
          </div>
        )}
      </section>

      {/* 邮件服务（注册验证码） */}
      <section className="rounded-card border border-ink-700 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink-50">邮件服务（注册验证码）</h2>
            <p className="mt-1 text-xs text-ink-500">
              官网访客注册时要给邮箱发 6 位验证码，没配这里的话访客无法完成注册
            </p>
          </div>
          <span
            className={`rounded-pill px-3 py-1 text-[11px] ${
              mailStatus?.configured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
          >
            {mailStatus?.configured ? '已配置，可发送' : '未配置'}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="text-xs text-ink-500">SMTP 主机</span>
            <input
              value={mail.host}
              onChange={(e) => setMail({ ...mail, host: e.target.value })}
              placeholder="smtp.qq.com"
              className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950/40 px-3 py-2 font-mono text-xs text-ink-50 focus:border-accent-blue focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs text-ink-500">端口</span>
            <input
              type="number"
              value={mail.port}
              onChange={(e) => setMail({ ...mail, port: Number(e.target.value) })}
              className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950/40 px-3 py-2 font-mono text-xs text-ink-50 focus:border-accent-blue focus:outline-none"
            />
            <span className="mt-0.5 block text-[11px] text-ink-400">587 用 STARTTLS，465 需勾选下方 SSL</span>
          </label>
          <label className="block">
            <span className="text-xs text-ink-500">SMTP 账号</span>
            <input
              value={mail.user}
              onChange={(e) => setMail({ ...mail, user: e.target.value })}
              placeholder="service@yingnuoke.com"
              className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950/40 px-3 py-2 font-mono text-xs text-ink-50 focus:border-accent-blue focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs text-ink-500">密码 / 授权码</span>
            <input
              type="password"
              value={mail.pass}
              onChange={(e) => setMail({ ...mail, pass: e.target.value })}
              placeholder={mailStatus?.hasPassword ? '已保存，留空则不修改' : 'QQ/163 邮箱填授权码'}
              className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950/40 px-3 py-2 font-mono text-xs text-ink-50 focus:border-accent-blue focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs text-ink-500">发件人显示地址</span>
            <input
              value={mail.from}
              onChange={(e) => setMail({ ...mail, from: e.target.value })}
              placeholder="留空则与账号相同"
              className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950/40 px-3 py-2 font-mono text-xs text-ink-50 focus:border-accent-blue focus:outline-none"
            />
          </label>
          <label className="flex items-end gap-2 pb-2">
            <input
              type="checkbox"
              checked={mail.secure}
              onChange={(e) => setMail({ ...mail, secure: e.target.checked })}
              className="h-4 w-4 rounded border-ink-700"
            />
            <span className="text-xs text-ink-300">使用 SSL 直连（465 端口勾选）</span>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label className="block flex-1 sm:max-w-xs">
            <span className="text-xs text-ink-500">测试收件地址</span>
            <input
              value={mailTestTo}
              onChange={(e) => setMailTestTo(e.target.value)}
              placeholder={user?.email ?? 'you@company.com'}
              className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950/40 px-3 py-2 font-mono text-xs text-ink-50 focus:border-accent-blue focus:outline-none"
            />
          </label>
          <button type="button" className="btn-ghost text-xs" onClick={testMail} disabled={busy}>
            发送测试邮件
          </button>
          <button type="button" className="btn-primary text-xs" onClick={saveMail} disabled={busy}>
            保存邮件配置
          </button>
        </div>

        <p className="mt-3 text-[11px] leading-5 text-ink-500">
          密码以 AES 加密存在数据库里，不会回显。配好后让访客在官网「登录 / 注册 → 注册」里填邮箱获取验证码即可。
        </p>
      </section>

      {/* 备份 */}
      <section className="rounded-card border border-ink-700 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-800 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-ink-50">数据备份</h2>
            <p className="mt-1 text-xs text-ink-500">每天 3 点自动备份数据库与站点文件，本地保留 30 天；可在系统参数里配置云同步目录</p>
          </div>
          <button type="button" className="btn-primary text-xs" onClick={runBackup} disabled={busy}>
            {busy ? '备份中…' : '立即备份'}
          </button>
        </div>

        <div className="grid gap-3 border-b border-ink-800 px-5 py-4 sm:grid-cols-3">
          <label className="block">
            <span className="text-xs text-ink-500">云同步目录</span>
            <input
              value={backupTarget.copy_to_dir}
              onChange={(e) => setBackupTarget({ ...backupTarget, copy_to_dir: e.target.value })}
              placeholder="如 D:\\OneDrive\\inlook-backup"
              className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950/40 px-3 py-2 font-mono text-[11px] text-ink-50 focus:border-accent-blue focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs text-ink-500">对象存储 PUT 地址（可选）</span>
            <input
              value={backupTarget.upload_url}
              onChange={(e) => setBackupTarget({ ...backupTarget, upload_url: e.target.value })}
              placeholder="预签名上传地址"
              className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950/40 px-3 py-2 font-mono text-[11px] text-ink-50 focus:border-accent-blue focus:outline-none"
            />
          </label>
          <div className="flex items-end gap-2">
            <label className="block flex-1">
              <span className="text-xs text-ink-500">保留天数</span>
              <input
                type="number"
                value={backupTarget.retention_days}
                onChange={(e) => setBackupTarget({ ...backupTarget, retention_days: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950/40 px-3 py-2 font-mono text-[11px] text-ink-50 focus:border-accent-blue focus:outline-none"
              />
            </label>
            <button
              type="button"
              className="btn-ghost mb-0.5 text-xs"
              onClick={() =>
                adminApi
                  .updateSetting('backup.target', backupTarget)
                  .then(() => showToast('备份目标已保存'))
                  .catch((e) => showToast(e instanceof Error ? e.message : '保存失败'))
              }
            >
              保存
            </button>
          </div>
        </div>

        <div className="divide-y divide-ink-800">
          {backups.length === 0 && <p className="px-5 py-6 text-xs text-ink-400">暂无备份</p>}
          {backups.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-xs text-ink-50">{b.filename}</p>
                <p className="mt-0.5 text-[11px] text-ink-500">
                  {fmtTime(b.createdAt)} · {fmtBytes(b.sizeBytes)} · {b.tableCount} 张表 / {b.rowCount} 行
                  {b.cloudUrl ? ' · 已同步云端' : ''}
                  {b.errorMessage ? ` · ${b.errorMessage}` : ''}
                </p>
              </div>
              <a
                className="text-xs text-accent-blue hover:underline"
                href={`/api/admin/backups/${b.id}/download`}
                onClick={(e) => {
                  // 下载接口需要 Authorization 头，这里用 fetch 拿 blob 更稳
                  e.preventDefault()
                  const tk = localStorage.getItem('inlook_admin_token') ?? ''
                  fetch(`/api/admin/backups/${b.id}/download`, {
                    headers: { Authorization: `Bearer ${tk}`, 'x-access-token': tk },
                  })
                    .then((res) => res.blob())
                    .then((blob) => {
                      const url = URL.createObjectURL(blob)
                      const a = document.createElement('a')
                      a.href = url
                      a.download = b.filename
                      a.click()
                      URL.revokeObjectURL(url)
                    })
                    .catch(() => showToast('下载失败'))
                }}
              >
                下载
              </a>
              <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => restore(b)}>
                恢复
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 官网内容：日常改文案请去「网站内容」，这里只留给批量替换 */}
      <section className="rounded-card border border-ink-700 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink-50">官网文案（高级）</h2>
            <p className="mt-1 text-xs text-ink-500">
              日常改字、传 Logo、换图片请用左侧「网站内容」；这里用于整段复制/批量替换
            </p>
          </div>
          <div className="flex gap-2">
            <a href="#/admin/content" className="btn-ghost text-xs">
              去「网站内容」
            </a>
            <button type="button" className="btn-primary text-xs" onClick={saveContent}>
              保存文案
            </button>
          </div>
        </div>
        <details className="mt-3">
          <summary className="cursor-pointer text-xs text-ink-400 hover:text-ink-100">展开 JSON 编辑器</summary>
          <textarea
            rows={14}
            value={contentText}
            onChange={(e) => setContentText(e.target.value)}
            className="mt-3 w-full resize-y rounded-lg border border-ink-700 bg-ink-950/40 p-3 font-mono text-xs leading-6 text-ink-50 focus:border-accent-blue focus:outline-none"
            spellCheck={false}
          />
        </details>
      </section>

      {/* 客户额度（平台管理员） */}
      {tenants.length > 0 && (
        <section className="overflow-x-auto rounded-card border border-ink-700 bg-white">
          <div className="border-b border-ink-800 px-5 py-4">
            <h2 className="text-sm font-semibold text-ink-50">客户与额度</h2>
            <p className="mt-1 text-xs text-ink-500">-1 表示不限量；新客户默认 20 次试用</p>
          </div>
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-ink-800 text-xs text-ink-500">
              <tr>
                <th className="px-5 py-3 font-medium">客户</th>
                <th className="px-5 py-3 font-medium">套餐</th>
                <th className="px-5 py-3 font-medium">已用 / 额度</th>
                <th className="px-5 py-3 font-medium">调整额度</th>
                <th className="px-5 py-3 font-medium">创建时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800">
              {tenants.map((t) => (
                <tr key={t.id}>
                  <td className="px-5 py-3">
                    <p className="text-ink-50">{t.name}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-500">{t.slug}</p>
                  </td>
                  <td className="px-5 py-3 text-xs text-ink-300">{t.plan}</td>
                  <td className="px-5 py-3 font-mono text-xs text-ink-300">
                    {t.quotaUsed} / {t.quotaLimit < 0 ? '∞' : t.quotaLimit}
                  </td>
                  <td className="px-5 py-3">
                    <input
                      type="number"
                      defaultValue={t.quotaLimit}
                      onBlur={(e) => {
                        if (Number(e.target.value) !== t.quotaLimit) saveQuota(t, e.target.value)
                      }}
                      className="w-24 rounded border border-ink-700 bg-ink-950/40 px-2 py-1 font-mono text-xs text-ink-50 focus:border-accent-blue focus:outline-none"
                    />
                  </td>
                  <td className="px-5 py-3 text-[11px] text-ink-500">{fmtTime(t.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* 成员 */}
      <section className="overflow-x-auto rounded-card border border-ink-700 bg-white">
        <div className="border-b border-ink-800 px-5 py-4">
          <h2 className="text-sm font-semibold text-ink-50">成员（{members.length}）</h2>
        </div>
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="border-b border-ink-800 text-xs text-ink-500">
            <tr>
              <th className="px-5 py-3 font-medium">成员</th>
              <th className="px-5 py-3 font-medium">角色</th>
              <th className="px-5 py-3 font-medium">状态</th>
              <th className="px-5 py-3 font-medium">最近登录</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-800">
            {members.map((m) => (
              <tr key={m.id}>
                <td className="px-5 py-3">
                  <p className="text-ink-50">{m.name ?? '—'}</p>
                  <p className="mt-0.5 text-[11px] text-ink-500">{m.email}</p>
                </td>
                <td className="px-5 py-3 text-xs text-ink-300">{m.role}</td>
                <td className="px-5 py-3">
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] ${
                      m.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-ink-800 text-ink-400'
                    }`}
                  >
                    {m.isActive ? '正常' : '停用'}
                  </span>
                </td>
                <td className="px-5 py-3 text-[11px] text-ink-500">{fmtTime(m.lastLoginAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* 审计日志 */}
      <section className="rounded-card border border-ink-700 bg-white">
        <div className="border-b border-ink-800 px-5 py-4">
          <h2 className="text-sm font-semibold text-ink-50">最近操作（审计）</h2>
        </div>
        <div className="divide-y divide-ink-800">
          {audit.length === 0 && <p className="px-5 py-6 text-xs text-ink-400">暂无操作记录</p>}
          {audit.map((a) => (
            <div key={a.id} className="flex flex-wrap items-baseline gap-2 px-5 py-2.5">
              <span className="font-mono text-[11px] text-ink-500">{fmtTime(a.createdAt)}</span>
              <span className="text-xs text-ink-50">{a.action}</span>
              {a.targetType && (
                <span className="text-[11px] text-ink-400">
                  {a.targetType}:{a.targetId}
                </span>
              )}
              <span className="text-[11px] text-ink-400">{a.ip}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 系统参数 */}
      <section className="rounded-card border border-ink-700 bg-white p-5">
        <h2 className="text-sm font-semibold text-ink-50">系统参数</h2>
        <div className="mt-4 space-y-2">
          {configs.map((c) => (
            <div key={c.key} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink-800 pb-2">
              <div>
                <p className="font-mono text-xs text-ink-300">{c.key}</p>
                {c.description && <p className="mt-0.5 text-[11px] text-ink-500">{c.description}</p>}
              </div>
              <p className="max-w-[60%] truncate font-mono text-[11px] text-ink-500">
                {typeof c.value === 'object' ? JSON.stringify(c.value) : String(c.value)}
              </p>
            </div>
          ))}
          {configs.length === 0 && <p className="text-xs text-ink-400">暂无系统参数</p>}
        </div>
      </section>

      <section className="rounded-card border border-amber-200 bg-amber-50 p-5">
        <h2 className="text-sm font-semibold text-amber-800">安全提示</h2>
        <ul className="mt-2 space-y-1 text-xs leading-6 text-amber-700">
          <li>· 站内 API Key 均以 AES-256-GCM 加密存储，后台只显示末四位</li>
          <li>· 生产部署前必须更换 ENCRYPTION_KEY 与 JWT_SECRET</li>
          <li>· 恢复备份后需执行 npm run db:restore 并重启服务</li>
          <li>· 建议配置飞书/钉钉 Webhook，线路异常时第一时间收到通知</li>
        </ul>
      </section>
    </div>
  )
}
