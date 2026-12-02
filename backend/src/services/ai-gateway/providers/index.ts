/**
 * AI Provider 适配层
 *
 * 支持三类协议：
 * - openai：OpenAI 兼容（绝大多数国内厂商与自建网关都兼容）
 * - anthropic：Claude Messages API
 * - custom：自定义，需在 extraHeaders / config 中补充鉴权
 *
 * 请求地址由 vendors.buildEndpoint 统一拼接（支持自定义端口与 API 路径），
 * 这里只负责按协议组装请求体、发请求、解析响应。
 */
import fs from 'node:fs';
import path from 'node:path';

export type Protocol = 'openai' | 'anthropic' | 'gemini' | 'custom';

export type Capability = 'image' | 'text' | 'video' | 'audio';

export interface ProviderRequest {
  /** 完整请求地址（已含端口与路径） */
  endpoint: string;
  apiKey: string;
  model: string;
  prompt: string;
  capability: Capability;
  protocol: Protocol;
  extraHeaders?: Record<string, string> | null;
  referenceImagePath?: string;
  /** 出图像素尺寸，如 1024x1024（厂商要求枚举值时必填） */
  size?: string;
  timeoutMs?: number;
  /** 原始文本响应直接返回时用 */
  responseMode?: 'text' | 'image-base64';
}

export interface ProviderResponse {
  content: string;
  mimeType: string;
}

export interface AIProvider {
  readonly protocol: Protocol;
  generate(req: ProviderRequest): Promise<ProviderResponse>;
}

const DEFAULT_TIMEOUT = 120_000;

function buildHeaders(req: ProviderRequest): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(req.extraHeaders ?? {}),
  };

  if (req.protocol === 'anthropic') {
    headers['x-api-key'] = req.apiKey;
    headers['anthropic-version'] = '2023-06-01';
  } else if (req.apiKey) {
    headers.Authorization = `Bearer ${req.apiKey}`;
  }

  return headers;
}

/** 判断该请求应走图像生成还是文本生成 */
function resolveMode(req: ProviderRequest): 'image' | 'text' {
  if (req.responseMode) return req.responseMode === 'image-base64' ? 'image' : 'text';
  if (req.referenceImagePath) return 'image';
  // 端点里包含图像相关路径，按图像处理
  if (/images?\/(generations|edits|synthesis)|image_generation/i.test(req.endpoint)) return 'image';
  return req.capability === 'image' ? 'image' : 'text';
}

class OpenAICompatibleProvider implements AIProvider {
  readonly protocol: Protocol = 'openai';

  async generate(req: ProviderRequest): Promise<ProviderResponse> {
    const timeout = req.timeoutMs ?? DEFAULT_TIMEOUT;
    const mode = resolveMode(req);

    if (mode === 'image' && req.referenceImagePath && fs.existsSync(req.referenceImagePath)) {
      return this.editImage(req, timeout);
    }
    if (mode === 'image') {
      return this.textToImage(req, timeout);
    }
    return this.chat(req, timeout);
  }

  private async textToImage(req: ProviderRequest, timeout: number): Promise<ProviderResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const resp = await fetch(req.endpoint, {
        method: 'POST',
        headers: buildHeaders(req),
        body: JSON.stringify({
          model: req.model,
          prompt: req.prompt,
          response_format: 'b64_json',
          n: 1,
          ...(req.size ? { image_size: req.size, size: req.size } : {}),
        }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        const body = await resp.text().catch(() => '');
        throw new Error(`HTTP ${resp.status}: ${truncate(body) || resp.statusText}`);
      }

      const data = (await resp.json()) as {
        data?: { b64_json?: string; url?: string }[];
        images?: string[];
      };

      const b64 = data.data?.[0]?.b64_json;
      if (b64) return { content: `data:image/png;base64,${b64}`, mimeType: 'image/png' };

      const url = data.data?.[0]?.url ?? data.images?.[0];
      if (url) return { content: url, mimeType: 'image/url' };

      throw new Error('供应商未返回图片数据');
    } finally {
      clearTimeout(timer);
    }
  }

  private async editImage(req: ProviderRequest, timeout: number): Promise<ProviderResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const fileBuffer = fs.readFileSync(path.resolve(req.referenceImagePath!));
      const form = new FormData();
      form.append('model', req.model);
      form.append('prompt', req.prompt);
      form.append('response_format', 'b64_json');
      form.append('image', new Blob([fileBuffer], { type: 'image/png' }), 'reference.png');

      const headers = buildHeaders(req);
      delete headers['Content-Type']; // 交给 FormData 自动设置边界

      const resp = await fetch(req.endpoint.replace(/generations$/, 'edits'), {
        method: 'POST',
        headers,
        body: form,
        signal: controller.signal,
      });

      if (!resp.ok) {
        const body = await resp.text().catch(() => '');
        throw new Error(`HTTP ${resp.status}: ${truncate(body) || resp.statusText}`);
      }

      const data = (await resp.json()) as { data?: { b64_json?: string }[] };
      const b64 = data.data?.[0]?.b64_json;
      if (!b64) throw new Error('供应商未返回图片数据');
      return { content: `data:image/png;base64,${b64}`, mimeType: 'image/png' };
    } finally {
      clearTimeout(timer);
    }
  }

  private async chat(req: ProviderRequest, timeout: number): Promise<ProviderResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const resp = await fetch(req.endpoint, {
        method: 'POST',
        headers: buildHeaders(req),
        body: JSON.stringify({
          model: req.model,
          messages: [{ role: 'user', content: req.prompt }],
          temperature: 0.7,
        }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        const body = await resp.text().catch(() => '');
        throw new Error(`HTTP ${resp.status}: ${truncate(body) || resp.statusText}`);
      }

      const data = (await resp.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const text = data.choices?.[0]?.message?.content;
      if (!text) throw new Error('供应商未返回文本内容');
      return { content: text, mimeType: 'text/plain' };
    } finally {
      clearTimeout(timer);
    }
  }
}

class AnthropicProvider implements AIProvider {
  readonly protocol: Protocol = 'anthropic';

  async generate(req: ProviderRequest): Promise<ProviderResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? DEFAULT_TIMEOUT);
    try {
      const resp = await fetch(req.endpoint, {
        method: 'POST',
        headers: buildHeaders(req),
        body: JSON.stringify({
          model: req.model,
          max_tokens: 2048,
          messages: [{ role: 'user', content: req.prompt }],
        }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        const body = await resp.text().catch(() => '');
        throw new Error(`HTTP ${resp.status}: ${truncate(body) || resp.statusText}`);
      }

      const data = (await resp.json()) as { content?: { text?: string }[] };
      const text = data.content?.map((c) => c.text ?? '').join('');
      if (!text) throw new Error('供应商未返回文本内容');
      return { content: text, mimeType: 'text/plain' };
    } finally {
      clearTimeout(timer);
    }
  }
}

function truncate(text: string, max = 300): string {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export function getProviderByProtocol(protocol: Protocol): AIProvider {
  switch (protocol) {
    case 'anthropic':
      return new AnthropicProvider();
    case 'gemini':
    case 'custom':
    case 'openai':
    default:
      return new OpenAICompatibleProvider();
  }
}
