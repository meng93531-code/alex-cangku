/**
 * 告警通知服务
 *
 * 触发场景：
 * - 全部 AI 线路挂掉（ALL_LINES_DOWN）
 * - 单条线路连续 10 分钟熔断（DEAD）
 * - 管理员手动触发测试
 *
 * 通知通道：邮件 + 飞书/钉钉 Webhook
 */
import nodemailer from 'nodemailer';
import { config } from '../../config/index.js';

interface AlertContext {
  tenantId?: string;
  title: string;
  message: string;
  details?: Record<string, unknown>;
  level?: 'info' | 'warning' | 'critical';
}

class NotificationService {
  private emailTransport: nodemailer.Transporter | null = null;

  constructor() {
    if (config.smtp.host && config.smtp.user && config.smtp.pass) {
      this.emailTransport = nodemailer.createTransport({
        host: config.smtp.host,
        port: config.smtp.port,
        secure: config.smtp.port === 465,
        auth: {
          user: config.smtp.user,
          pass: config.smtp.pass,
        },
      });
    }
  }

  async sendAlert(ctx: AlertContext): Promise<void> {
    const level = ctx.level ?? 'warning';
    const tasks: Promise<void>[] = [];

    tasks.push(this.sendEmail(ctx));
    tasks.push(this.sendFeishu(ctx));
    tasks.push(this.sendDingtalk(ctx));

    await Promise.allSettled(tasks);
  }

  async alertAllLinesDown(tenantId: string): Promise<void> {
    await this.sendAlert({
      tenantId,
      title: '🚨 全部 AI 线路不可用',
      message: '当前租户的所有 AI 生成线路均已熔断，请立即检查 API Key 和上游服务状态。',
      level: 'critical',
    });
  }

  async alertLineDead(lineName: string, tenantId?: string): Promise<void> {
    await this.sendAlert({
      tenantId,
      title: `🔴 AI 线路已标记为 Dead：${lineName}`,
      message: '该线路连续 10 分钟全部请求失败，已标记为 Dead。请检查 API Key 是否过期、额度是否耗尽。',
      level: 'critical',
    });
  }

  private async sendEmail(ctx: AlertContext): Promise<void> {
    if (!this.emailTransport || !config.smtp.to) return;

    const body = [
      `标题: ${ctx.title}`,
      `时间: ${new Date().toISOString()}`,
      ctx.tenantId ? `租户: ${ctx.tenantId}` : null,
      `级别: ${ctx.level}`,
      '',
      ctx.message,
      ctx.details ? `\n详情:\n${JSON.stringify(ctx.details, null, 2)}` : null,
    ].filter(Boolean).join('\n');

    try {
      await this.emailTransport.sendMail({
        from: config.smtp.user,
        to: config.smtp.to,
        subject: `[INLOOK 告警] ${ctx.title}`,
        text: body,
      });
    } catch (err) {
      console.error('[alert-email] send failed:', err instanceof Error ? err.message : err);
    }
  }

  private async sendFeishu(ctx: AlertContext): Promise<void> {
    if (!config.feishuWebhook) return;

    const emoji = ctx.level === 'critical' ? '🚨' : ctx.level === 'warning' ? '⚠️' : 'ℹ️';
    const body = [
      `${emoji} **${ctx.title}**`,
      '',
      ctx.message,
      ctx.tenantId ? `租户 ID: ${ctx.tenantId}` : null,
      '',
      `时间: ${new Date().toLocaleString()}`,
    ].filter(Boolean).join('\n');

    try {
      await fetch(config.feishuWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          msg_type: 'interactive',
          card: {
            header: {
              title: { tag: 'plain_text', content: ctx.title },
              template: ctx.level === 'critical' ? 'red' : ctx.level === 'warning' ? 'orange' : 'blue',
            },
            elements: [
              {
                tag: 'markdown',
                content: body,
              },
            ],
          },
        }),
      });
    } catch (err) {
      console.error('[alert-feishu] send failed:', err instanceof Error ? err.message : err);
    }
  }

  private async sendDingtalk(ctx: AlertContext): Promise<void> {
    if (!config.dingtalkWebhook) return;

    const emoji = ctx.level === 'critical' ? '🚨' : ctx.level === 'warning' ? '⚠️' : 'ℹ️';
    const text = `${emoji} **${ctx.title}**\n\n${ctx.message}\n\n时间: ${new Date().toLocaleString()}${ctx.tenantId ? `\n租户: ${ctx.tenantId}` : ''}`;

    try {
      await fetch(config.dingtalkWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          msgtype: 'markdown',
          markdown: {
            title: ctx.title,
            text,
          },
        }),
      });
    } catch (err) {
      console.error('[alert-dingtalk] send failed:', err instanceof Error ? err.message : err);
    }
  }
}

export const notifier = new NotificationService();
