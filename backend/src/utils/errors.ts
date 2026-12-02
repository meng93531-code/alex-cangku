/**
 * 统一错误类型
 */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const Errors = {
  // 400 参数
  VALIDATION_ERROR: (details: unknown) =>
    new AppError('VALIDATION_ERROR', 400, '参数校验失败', details),

  // 401 鉴权
  UNAUTHORIZED: (msg = '未登录或登录已过期') => new AppError('UNAUTHORIZED', 401, msg),
  INVALID_CREDENTIALS: () => new AppError('INVALID_CREDENTIALS', 401, '邮箱或密码错误'),

  // 403 权限
  FORBIDDEN: (msg = '无权执行此操作') => new AppError('FORBIDDEN', 403, msg),
  TENANT_SUSPENDED: () => new AppError('TENANT_SUSPENDED', 403, '该组织已被暂停使用'),

  // 404 资源
  NOT_FOUND: (msg = '资源不存在') => new AppError('NOT_FOUND', 404, msg),

  // 409 冲突
  CONFLICT: (msg = '资源冲突') => new AppError('CONFLICT', 409, msg),

  // 429 限流
  RATE_LIMITED: () => new AppError('RATE_LIMITED', 429, '请求过于频繁，请稍后再试'),

  // 402/403 额度
  QUOTA_EXCEEDED: (msg = '试用额度已用完，请联系管理员开通更多次数') =>
    new AppError('QUOTA_EXCEEDED', 403, msg),

  // 500 内部
  INTERNAL: (msg = '服务器内部错误') => new AppError('INTERNAL', 500, msg),

  // 503 AI 线路
  /** detail 传具体失败原因，便于后台一眼看到是「模型名错」还是「Key 失效」 */
  ALL_LINES_DOWN: (detail?: string) =>
    new AppError(
      'ALL_LINES_DOWN',
      503,
      detail ? `所有 AI 线路均不可用：${detail}` : '所有 AI 线路均不可用，请稍后再试',
    ),
  LINE_TIMEOUT: () => new AppError('LINE_TIMEOUT', 504, 'AI 线路响应超时'),
  PROMPT_BLOCKED: (reason: string) =>
    new AppError('PROMPT_BLOCKED', 400, `提示词未通过安全审查：${reason}`),
};
