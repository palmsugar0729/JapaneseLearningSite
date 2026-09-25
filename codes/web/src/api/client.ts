/**
 * API HTTP 客户端
 * 后端启动后通过此模块通信，未登录时使用 localStorage 兜底
 */

import { ref } from 'vue'

// 同域相对路径：开发时由 Vite proxy 转发到本地后端，生产时由 Nginx 反代到后端
const API_BASE = '/api'

// 响应式状态，Vue computed 可以追踪变化
const _token = ref<string | null>(localStorage.getItem('japanese-learning:token'))

export function getToken(): string | null {
  return _token.value
}

export function setToken(token: string | null): void {
  _token.value = token
  if (token) {
    localStorage.setItem('japanese-learning:token', token)
  } else {
    localStorage.removeItem('japanese-learning:token')
  }
}

export interface UserInfo {
  id: number
  username: string
}

// 与 token 一样持久化，否则刷新页面后导航栏的用户名会变空
const USER_STORAGE_KEY = 'japanese-learning:user'

function readStoredUser(): UserInfo | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as UserInfo) : null
  } catch {
    return null
  }
}

const _user = ref<UserInfo | null>(readStoredUser())

export function getUser(): UserInfo | null {
  return _user.value
}

export function setUser(user: UserInfo | null): void {
  _user.value = user
  if (user) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user))
  } else {
    localStorage.removeItem(USER_STORAGE_KEY)
  }
}

/** 请求失败时抛出的错误，带上状态码与完整响应体 */
export interface ApiError extends Error {
  status: number
  body: Record<string, any>
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const token = _token.value
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  if (!res.ok) {
    const data = await res.json().catch(() => ({ error: res.statusText }))

    // 401 = token 无效/过期；410 = token 签名有效但账号已被注销。
    // 两种都清掉本地凭证，否则页面会一直显示「已登录」而每个请求都失败。
    // （410 时本机进度镜像由调用方的注销流程负责清，见 DeleteAccount.vue）
    if (res.status === 401 || res.status === 410) {
      setToken(null)
      setUser(null)
    }

    // 保留完整 body 与 status：调用方可能需要 error 之外的字段
    // （如改名被拒时的 nextAvailableAt）。现有的 `e.message` 用法不受影响。
    const err = new Error(data.error || `HTTP ${res.status}`) as ApiError
    err.status = res.status
    err.body = data
    throw err
  }

  return res.json()
}

export const api = {
  get<T>(path: string): Promise<T> {
    return request<T>('GET', path)
  },
  put<T>(path: string, data: unknown): Promise<T> {
    return request<T>('PUT', path, data)
  },
  post<T>(path: string, data: unknown): Promise<T> {
    return request<T>('POST', path, data)
  },
}
