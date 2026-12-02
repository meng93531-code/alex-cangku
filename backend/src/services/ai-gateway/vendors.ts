/**
 * 模型供应商注册表
 *
 * 每个供应商定义：
 * - 协议类型（protocol）：决定用哪套适配器发请求
 * - 默认接入地址与端口
 * - 默认 API 路径
 * - 常用模型清单
 * - 支持的能力（图像 / 文本 / 视频 / 音频）
 *
 * 前端据此自动填充表单，后端据此选择适配器。
 */

export type Protocol = 'openai' | 'anthropic' | 'gemini' | 'custom';

export type Capability = 'image' | 'text' | 'video' | 'audio';

export type VendorMeta = {
  id: string;
  label: string;
  protocol: Protocol;
  defaultBaseUrl: string;
  defaultPort: number | null;
  defaultApiPath: string;
  /** 按能力区分的默认路径：切换能力时自动换路径，避免"文本线路填了出图路径" */
  paths?: Partial<Record<Capability, string>>;
  capabilities: Capability[];
  models: string[];
  /** 控制台申请 Key 的地址 */
  consoleUrl?: string;
  note?: string;
};

export const VENDORS: VendorMeta[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    protocol: 'openai',
    defaultBaseUrl: 'https://api.openai.com',
    defaultPort: 443,
    defaultApiPath: '/v1/images/generations',
    paths: { image: '/v1/images/generations', text: '/v1/chat/completions', audio: '/v1/audio/speech' },
    capabilities: ['image', 'text', 'audio'],
    models: ['gpt-image-1', 'dall-e-3', 'gpt-4o', 'gpt-4o-mini', 'text-embedding-3-small'],
    consoleUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'azure-openai',
    label: 'Azure OpenAI',
    protocol: 'openai',
    defaultBaseUrl: 'https://YOUR-RESOURCE.openai.azure.com',
    defaultPort: 443,
    defaultApiPath: '/openai/deployments/YOUR-DEPLOYMENT/images/generations?api-version=2024-02-01',
    capabilities: ['image', 'text'],
    models: ['gpt-image-1', 'dall-e-3', 'gpt-4o'],
    note: '需把地址中的 YOUR-RESOURCE 与 YOUR-DEPLOYMENT 替换为实际值',
  },
  {
    id: 'doubao',
    label: '豆包（火山方舟）',
    protocol: 'openai',
    defaultBaseUrl: 'https://ark.cn-beijing.volces.com',
    defaultPort: 443,
    defaultApiPath: '/api/v3/images/generations',
    paths: { image: '/api/v3/images/generations', text: '/api/v3/chat/completions' },
    capabilities: ['image', 'text', 'video'],
    models: ['doubao-seedream-3-0-t2i', 'doubao-pro-32k', 'doubao-vision-pro'],
    consoleUrl: 'https://console.volcengine.com/ark',
  },
  {
    id: 'dashscope',
    label: '通义千问（阿里云百炼）',
    protocol: 'openai',
    defaultBaseUrl: 'https://dashscope.aliyuncs.com',
    defaultPort: 443,
    defaultApiPath: '/api/v1/services/aigc/text2image/image-synthesis',
    paths: { image: '/api/v1/services/aigc/text2image/image-synthesis', text: '/compatible-mode/v1/chat/completions' },
    capabilities: ['image', 'text'],
    models: ['wanx-v1', 'wanx2.1-t2i-turbo', 'qwen-max', 'qwen-plus'],
    consoleUrl: 'https://bailian.console.aliyun.com',
  },
  {
    id: 'zhipu',
    label: '智谱 GLM',
    protocol: 'openai',
    defaultBaseUrl: 'https://open.bigmodel.cn',
    defaultPort: 443,
    defaultApiPath: '/api/paas/v4/images/generations',
    paths: { image: '/api/paas/v4/images/generations', text: '/api/paas/v4/chat/completions' },
    capabilities: ['image', 'text'],
    models: ['cogview-3-plus', 'cogview-4', 'glm-4-plus', 'glm-4-flash'],
    consoleUrl: 'https://open.bigmodel.cn/usercenter/apikeys',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek 深度求索',
    protocol: 'openai',
    defaultBaseUrl: 'https://api.deepseek.com',
    defaultPort: 443,
    defaultApiPath: '/v1/chat/completions',
    paths: { text: '/v1/chat/completions' },
    capabilities: ['text'],
    models: ['deepseek-chat', 'deepseek-reasoner'],
    consoleUrl: 'https://platform.deepseek.com/api_keys',
  },
  {
    id: 'moonshot',
    label: 'Kimi（月之暗面）',
    protocol: 'openai',
    defaultBaseUrl: 'https://api.moonshot.cn',
    defaultPort: 443,
    defaultApiPath: '/v1/chat/completions',
    paths: { text: '/v1/chat/completions' },
    capabilities: ['text'],
    models: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'],
    consoleUrl: 'https://platform.moonshot.cn/console/api-keys',
  },
  {
    id: 'siliconflow',
    label: '硅基流动 SiliconFlow',
    protocol: 'openai',
    defaultBaseUrl: 'https://api.siliconflow.cn',
    defaultPort: 443,
    defaultApiPath: '/v1/images/generations',
    paths: { image: '/v1/images/generations', text: '/v1/chat/completions', audio: '/v1/audio/speech' },
    capabilities: ['image', 'text', 'audio'],
    models: ['Kwai-Kolors/Kolors', 'Qwen/Qwen2.5-72B-Instruct', 'deepseek-ai/DeepSeek-V3'],
    consoleUrl: 'https://cloud.siliconflow.cn/account/ak',
    note: '一个 Key 可调多家开源模型，适合做低成本备用线路',
  },
  {
    id: 'baidu',
    label: '百度文心一言',
    protocol: 'custom',
    defaultBaseUrl: 'https://aip.baidubce.com',
    defaultPort: 443,
    defaultApiPath: '/rpc/2.0/ai_custom/v1/wenxinworkshop/chat/completions',
    capabilities: ['image', 'text'],
    models: ['ernie-4.0-8k', 'ernie-3.5-8k', 'ernie-vilg-v2'],
    consoleUrl: 'https://console.bce.baidu.com/qianfan',
    note: '鉴权方式为 access_token，需单独适配',
  },
  {
    id: 'hunyuan',
    label: '腾讯混元',
    protocol: 'custom',
    defaultBaseUrl: 'https://hunyuan.tencentcloudapi.com',
    defaultPort: 443,
    defaultApiPath: '/',
    capabilities: ['image', 'text'],
    models: ['hunyuan-lite', 'hunyuan-standard', 'hunyuan-image'],
    note: '腾讯云签名鉴权，需配置 SecretId/SecretKey',
  },
  {
    id: 'minimax',
    label: 'MiniMax',
    protocol: 'openai',
    defaultBaseUrl: 'https://api.minimax.chat',
    defaultPort: 443,
    defaultApiPath: '/v1/image_generation',
    paths: { image: '/v1/image_generation', text: '/v1/chat/completions' },
    capabilities: ['image', 'text', 'audio'],
    models: ['image-01', 'abab6.5s-chat', 'speech-02'],
    consoleUrl: 'https://platform.minimaxi.com/user-center/basic-information/interface-key',
  },
  {
    id: 'ollama',
    label: 'Ollama（本地部署）',
    protocol: 'openai',
    defaultBaseUrl: 'http://localhost',
    defaultPort: 11434,
    defaultApiPath: '/v1/chat/completions',
    paths: { image: '/v1/images/generations', text: '/v1/chat/completions' },
    capabilities: ['text', 'image'],
    models: ['llama3.1', 'qwen2.5', 'llava'],
    note: '本机运行，无需 Key，适合内网私有化场景',
  },
  {
    id: 'custom',
    label: '自定义（OpenAI 兼容）',
    protocol: 'openai',
    defaultBaseUrl: 'http://localhost',
    defaultPort: 8000,
    defaultApiPath: '/v1/chat/completions',
    paths: { image: '/v1/images/generations', text: '/v1/chat/completions' },
    capabilities: ['image', 'text', 'video', 'audio'],
    models: [],
    note: '任何兼容 OpenAI 协议的网关或自建服务',
  },
];

export const VENDOR_MAP = new Map(VENDORS.map((v) => [v.id, v]));

export function getVendor(id: string): VendorMeta {
  return (
    VENDOR_MAP.get(id) ?? {
      id,
      label: id,
      protocol: 'openai',
      defaultBaseUrl: '',
      defaultPort: 443,
      defaultApiPath: '/v1/chat/completions',
      capabilities: ['text'],
      models: [],
    }
  );
}

/**
 * 拼接完整请求地址
 * 支持三种配置方式：
 * 1. 只填 baseUrl（含端口）：https://api.openai.com → https://api.openai.com/v1/...
 * 2. baseUrl + port：http://localhost + 11434 → http://localhost:11434/v1/...
 * 3. baseUrl 已含完整路径 → 直接使用
 */
export function buildEndpoint(baseUrl: string, port: number | null, apiPath: string): string {
  let url = (baseUrl ?? '').trim();
  if (!url) return '';

  url = url.replace(/\/+$/, '');

  // baseUrl 里已带端口就不再补
  const hasPort = /:\d+(\/|$)/.test(url);
  if (port && !hasPort) {
    url = `${url}:${port}`;
  }

  const path = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  // 已包含该路径则直接返回，避免重复拼接
  if (url.includes(path.split('?')[0])) return url;

  return `${url}${path}`;
}
