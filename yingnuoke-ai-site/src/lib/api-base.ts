/**
 * 后端地址
 *
 * 本地开发留空，走 Vite 代理；
 * 发布静态站时在构建环境设置 VITE_API_BASE_URL=https://api.example.com。
 */
export const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''
