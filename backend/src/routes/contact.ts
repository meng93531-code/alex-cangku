/**
 * 官网联系表单（公开接口，无需登录）
 *
 * POST /api/contact  提交线索 → 写入 leads + 异步通知运营方
 * GET  /api/contact/health 简单探活
 */
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { db } from '../db/index.js';
import { leads, tenants } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { Errors } from '../utils/errors.js';

const ContactSchema = z.object({
  name: z.string().min(1, '请填写姓名').max(128),
  company: z.string().max(255).optional().default(''),
  contact: z.string().min(1, '请填写电话或微信').max(255),
  email: z.string().max(255).optional().default(''),
  interestedServices: z.array(z.string().max(64)).max(10).optional().default([]),
  message: z.string().max(2000).optional().default(''),
});

export async function registerContactRoutes(app: FastifyInstance) {
  app.post('/', async (request, reply) => {
    const body = ContactSchema.parse(request.body);

    // 官网线索统一归属主租户（第一个活跃租户）
    const rows = await db.select().from(tenants).where(eq(tenants.status, 'active')).limit(1);
    if (rows.length === 0) {
      throw Errors.INTERNAL('尚未初始化租户，请先运行 npm run seed');
    }
    const tenantId = rows[0].id;

    const leadId = randomUUID();
    await db.insert(leads).values({
      id: leadId,
      tenantId,
      name: body.name,
      company: body.company || null,
      contact: body.contact,
      email: body.email || null,
      interestedServices: body.interestedServices,
      message: body.message || null,
      source: 'website_contact',
      status: 'new',
    });

    // 异步通知运营方，不阻塞响应
    import('../services/notification/index.js')
      .then(({ notifier }) =>
        notifier.sendAlert({
          tenantId,
          level: 'info',
          title: `新的客户咨询：${body.name}`,
          message: [
            `公司：${body.company || '未填写'}`,
            `联系方式：${body.contact}`,
            `邮箱：${body.email || '未填写'}`,
            `意向业务：${body.interestedServices.length > 0 ? body.interestedServices.join(' / ') : '未选择'}`,
            `留言：${body.message || '无'}`,
          ].join('\n'),
        }),
      )
      .catch(() => {});

    return reply.status(201).send({
      leadId,
      message: '已收到，我们会尽快联系',
    });
  });

  app.get('/health', async () => ({ ok: true }));
}
