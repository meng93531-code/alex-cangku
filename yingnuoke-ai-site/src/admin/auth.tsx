import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { authApi, clearTokens, hasSessionFlag, setTokens, type LoginResult, type Quota } from './api'

type AuthState = {
  user: LoginResult['user'] | null
  tenant: LoginResult['tenant'] | null
  quota: Quota | null
  /** 内部账号（owner/admin）才能进后台；官网注册的成员账号是 member */
  isStaff: boolean
  loading: boolean
  login: (email: string, password: string) => Promise<LoginResult>
  signup: (body: { email: string; code: string; password: string; name?: string }) => Promise<void>
  logout: () => void
  /** 生成完一次后刷新剩余额度 */
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<LoginResult['user'] | null>(null)
  const [tenant, setTenant] = useState<LoginResult['tenant'] | null>(null)
  const [quota, setQuota] = useState<Quota | null>(null)
  const [loading, setLoading] = useState(true)

  const logout = useCallback(() => {
    clearTokens()
    setUser(null)
    setTenant(null)
    setQuota(null)
  }, [])

  useEffect(() => {
    const onUnauthorized = () => logout()
    window.addEventListener('inlook:unauthorized', onUnauthorized)
    return () => window.removeEventListener('inlook:unauthorized', onUnauthorized)
  }, [logout])

  const refreshUser = useCallback(async () => {
    if (!hasSessionFlag()) {
      setUser(null)
      setTenant(null)
      setQuota(null)
      return
    }
    const res = await authApi.me()
    setUser(res.user)
    setTenant(res.tenant)
    setQuota(res.quota ?? null)
  }, [])

  useEffect(() => {
    if (!hasSessionFlag()) {
      setLoading(false)
      return
    }
    authApi
      .me()
      .then((res) => {
        setUser(res.user)
        setTenant(res.tenant)
        setQuota(res.quota ?? null)
      })
      .catch(() => clearTokens())
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email: string, password: string): Promise<LoginResult> => {
    const res = await authApi.login(email, password)
    setTokens(res.accessToken, res.refreshToken)
    setUser(res.user)
    setTenant(res.tenant)
    setQuota(res.quota ?? null)
    return res
  }, [])

  const signup = useCallback(
    async (body: { email: string; code: string; password: string; name?: string }) => {
      const res = await authApi.signup(body)
      setTokens(res.accessToken, res.refreshToken)
      setUser(res.user)
      setTenant(res.tenant)
      setQuota(res.quota ?? null)
    },
    [],
  )

  const isStaff = user?.role === 'owner' || user?.role === 'admin'

  return (
    <AuthContext.Provider value={{ user, tenant, quota, isStaff, loading, login, signup, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用')
  return ctx
}
